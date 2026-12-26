#![no_std]
//! Spray: digital money spraying for celebrations.
//!
//! A host (the celebrant) opens an event. Guests, in the hall or abroad on the
//! livestream, spray notes at it. Every spray moves the token straight from the
//! guest to the host in the same transaction, minus a small platform fee, so the
//! contract never holds anyone's money. The contract keeps the running totals
//! and emits one event per spray, which is what the big screen at the party reads.
//!
//! Spraying is many small taps, so a guest does not sign each one with their
//! passkey. Instead they start a session once: one signature approves a token
//! budget for this contract (the token's own allowance, with its own expiry) and
//! registers a one-time ed25519 key bound to a single celebration. Taps are then
//! signed by that key and checked here. A stolen session key can only spray what
//! is left of the budget, and only to that celebration's host.

use soroban_sdk::{
    contract, contracterror, contractevent, contractimpl, contracttype, panic_with_error, token,
    xdr::ToXdr, Address, BytesN, Env, String,
};

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Event {
    pub host: Address,
    pub token: Address,
    pub title: String,
    pub kind: String,
    pub stream_url: String,
    pub created_at: u64,
    pub open: bool,
    /// Gross amount sprayed, before fees.
    pub total: i128,
    pub notes: u64,
    pub sprayers: u32,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Config {
    pub admin: Address,
    pub fee_to: Address,
    pub fee_bps: u32,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Session {
    pub event_id: u32,
    pub key: BytesN<32>,
    pub expires_at: u64,
    pub nonce: u64,
    pub name: String,
    pub origin: String,
}

#[contracttype]
enum Key {
    Config,
    Count,
    Event(u32),
    Given(u32, Address),
    Session(Address),
}

#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq, PartialOrd, Ord)]
#[repr(u32)]
pub enum Error {
    NotFound = 1,
    Closed = 2,
    BadNote = 3,
    BadCount = 4,
    TooLong = 5,
    BadFee = 6,
    NoSession = 7,
    SessionExpired = 8,
    BadExpiry = 9,
    BadBudget = 10,
}

#[contractevent]
pub struct EventOpened {
    #[topic]
    pub id: u32,
    #[topic]
    pub host: Address,
    pub title: String,
}

#[contractevent]
pub struct Sprayed {
    #[topic]
    pub id: u32,
    #[topic]
    pub guest: Address,
    pub note: i128,
    pub count: u32,
    pub amount: i128,
    pub name: String,
    pub origin: String,
    pub event_total: i128,
}

#[contractevent]
pub struct EventClosed {
    #[topic]
    pub id: u32,
    pub total: i128,
}

#[contractevent]
pub struct SessionStarted {
    #[topic]
    pub id: u32,
    #[topic]
    pub guest: Address,
    pub budget: i128,
    pub expires_at: u64,
}

const MAX_FEE_BPS: u32 = 500;
const MAX_COUNT: u32 = 200;
const MAX_SESSION_SECS: u64 = 60 * 60 * 24;
const DAY: u32 = 17_280;
const TTL: u32 = DAY * 120;

#[contract]
pub struct Spray;

fn cfg(env: &Env) -> Config {
    env.storage().instance().get(&Key::Config).unwrap()
}

fn load(env: &Env, id: u32) -> Event {
    env.storage()
        .persistent()
        .get(&Key::Event(id))
        .unwrap_or_else(|| panic_with_error!(env, Error::NotFound))
}

fn save(env: &Env, id: u32, ev: &Event) {
    let k = Key::Event(id);
    env.storage().persistent().set(&k, ev);
    env.storage().persistent().extend_ttl(&k, TTL, TTL);
}

fn check_len(env: &Env, s: &String, max: u32) {
    if s.len() > max {
        panic_with_error!(env, Error::TooLong);
    }
}

fn check_spray(env: &Env, ev: &Event, note: i128, count: u32) {
    if !ev.open {
        panic_with_error!(env, Error::Closed);
    }
    if note <= 0 {
        panic_with_error!(env, Error::BadNote);
    }
    if count == 0 || count > MAX_COUNT {
        panic_with_error!(env, Error::BadCount);
    }
}

/// Move the money, update the score, tell the big screen.
#[allow(clippy::too_many_arguments)]
fn settle(
    env: &Env,
    id: u32,
    mut ev: Event,
    guest: Address,
    note: i128,
    count: u32,
    name: String,
    origin: String,
    from_allowance: bool,
) -> i128 {
    let amount = note * count as i128;
    let c = cfg(env);
    let fee = amount * c.fee_bps as i128 / 10_000;
    let tok = token::Client::new(env, &ev.token);
    if from_allowance {
        let me = env.current_contract_address();
        tok.transfer_from(&me, &guest, &ev.host, &(amount - fee));
        if fee > 0 {
            tok.transfer_from(&me, &guest, &c.fee_to, &fee);
        }
    } else {
        tok.transfer(&guest, &ev.host, &(amount - fee));
        if fee > 0 {
            tok.transfer(&guest, &c.fee_to, &fee);
        }
    }

    let gk = Key::Given(id, guest.clone());
    let given: i128 = env.storage().persistent().get(&gk).unwrap_or(0);
    if given == 0 {
        ev.sprayers += 1;
    }
    env.storage().persistent().set(&gk, &(given + amount));
    env.storage().persistent().extend_ttl(&gk, TTL, TTL);

    ev.total += amount;
    ev.notes += count as u64;
    save(env, id, &ev);

    Sprayed {
        id,
        guest,
        note,
        count,
        amount,
        name,
        origin,
        event_total: ev.total,
    }
    .publish(env);
    ev.total
}

#[contractimpl]
impl Spray {
    pub fn __constructor(env: Env, admin: Address, fee_to: Address, fee_bps: u32) {
        if fee_bps > MAX_FEE_BPS {
            panic_with_error!(&env, Error::BadFee);
        }
        env.storage()
            .instance()
            .set(&Key::Config, &Config { admin, fee_to, fee_bps });
    }

    pub fn set_fee(env: Env, fee_to: Address, fee_bps: u32) {
        let mut c = cfg(&env);
        c.admin.require_auth();
        if fee_bps > MAX_FEE_BPS {
            panic_with_error!(&env, Error::BadFee);
        }
        c.fee_to = fee_to;
        c.fee_bps = fee_bps;
        env.storage().instance().set(&Key::Config, &c);
    }

    pub fn config(env: Env) -> Config {
        cfg(&env)
    }

    /// Open a celebration. Sprays in `token` go to `host`.
    pub fn open(
        env: Env,
        host: Address,
        token: Address,
        title: String,
        kind: String,
        stream_url: String,
    ) -> u32 {
        host.require_auth();
        check_len(&env, &title, 80);
        check_len(&env, &kind, 40);
        check_len(&env, &stream_url, 200);

        let id: u32 = env.storage().instance().get(&Key::Count).unwrap_or(0) + 1;
        env.storage().instance().set(&Key::Count, &id);
        env.storage().instance().extend_ttl(TTL, TTL);

        save(
            &env,
            id,
            &Event {
                host: host.clone(),
                token,
                title: title.clone(),
                kind,
                stream_url,
                created_at: env.ledger().timestamp(),
                open: true,
                total: 0,
                notes: 0,
                sprayers: 0,
            },
        );
        EventOpened { id, host, title }.publish(&env);
        id
    }

    pub fn set_stream(env: Env, id: u32, stream_url: String) {
        let mut ev = load(&env, id);
        ev.host.require_auth();
        check_len(&env, &stream_url, 200);
        ev.stream_url = stream_url;
        save(&env, id, &ev);
    }

    pub fn close(env: Env, id: u32) {
        let mut ev = load(&env, id);
        ev.host.require_auth();
        ev.open = false;
        save(&env, id, &ev);
        EventClosed { id, total: ev.total }.publish(&env);
    }

    /// Spray with the guest's own authorization. One call can carry a burst of taps.
    pub fn spray(
        env: Env,
        guest: Address,
        id: u32,
        note: i128,
        count: u32,
        name: String,
        origin: String,
    ) -> i128 {
        guest.require_auth();
        let ev = load(&env, id);
        check_spray(&env, &ev, note, count);
        check_len(&env, &name, 32);
        check_len(&env, &origin, 2);
        settle(&env, id, ev, guest, note, count, name, origin, false)
    }

    /// One passkey signature: approve `budget` of the event's token for this
    /// contract until `expires_at`, and register `key` to spray at event `id`.
    #[allow(clippy::too_many_arguments)]
    pub fn start_session(
        env: Env,
        guest: Address,
        id: u32,
        key: BytesN<32>,
        budget: i128,
        expires_at: u64,
        name: String,
        origin: String,
    ) {
        guest.require_auth();
        let ev = load(&env, id);
        if !ev.open {
            panic_with_error!(&env, Error::Closed);
        }
        let now = env.ledger().timestamp();
        if expires_at <= now || expires_at - now > MAX_SESSION_SECS {
            panic_with_error!(&env, Error::BadExpiry);
        }
        if budget < 0 {
            panic_with_error!(&env, Error::BadBudget);
        }
        check_len(&env, &name, 32);
        check_len(&env, &origin, 2);

        // The allowance lapses with the session (ledgers close about every 5s).
        let ledgers = ((expires_at - now) / 5 + 12) as u32;
        let until = env.ledger().sequence() + ledgers;
        token::Client::new(&env, &ev.token).approve(
            &guest,
            &env.current_contract_address(),
            &budget,
            &until,
        );

        let k = Key::Session(guest.clone());
        env.storage().temporary().set(
            &k,
            &Session {
                event_id: id,
                key,
                expires_at,
                nonce: 0,
                name,
                origin,
            },
        );
        env.storage().temporary().extend_ttl(&k, ledgers, ledgers);
        SessionStarted { id, guest, budget, expires_at }.publish(&env);
    }

    /// Spray signed by the session key. Pays only the session's celebration,
    /// only from the approved budget.
    pub fn spray_signed(
        env: Env,
        guest: Address,
        note: i128,
        count: u32,
        signature: BytesN<64>,
    ) -> i128 {
        let k = Key::Session(guest.clone());
        let mut s: Session = env
            .storage()
            .temporary()
            .get(&k)
            .unwrap_or_else(|| panic_with_error!(&env, Error::NoSession));
        if env.ledger().timestamp() >= s.expires_at {
            panic_with_error!(&env, Error::SessionExpired);
        }
        let msg = Self::spray_message(env.clone(), guest.clone(), s.nonce, note, count);
        env.crypto().ed25519_verify(&s.key, &msg.into(), &signature);
        s.nonce += 1;
        env.storage().temporary().set(&k, &s);

        let ev = load(&env, s.event_id);
        check_spray(&env, &ev, note, count);
        settle(&env, s.event_id, ev, guest, note, count, s.name, s.origin, true)
    }

    /// End a session early: zero the allowance and forget the key.
    pub fn end_session(env: Env, guest: Address) {
        guest.require_auth();
        let k = Key::Session(guest.clone());
        if let Some(s) = env.storage().temporary().get::<Key, Session>(&k) {
            let ev = load(&env, s.event_id);
            token::Client::new(&env, &ev.token).approve(
                &guest,
                &env.current_contract_address(),
                &0,
                &env.ledger().sequence(),
            );
            env.storage().temporary().remove(&k);
        }
    }

    /// The bytes a session key signs: sha256(xdr((contract, guest, nonce, note, count))).
    pub fn spray_message(env: Env, guest: Address, nonce: u64, note: i128, count: u32) -> BytesN<32> {
        let payload = (env.current_contract_address(), guest, nonce, note, count).to_xdr(&env);
        env.crypto().sha256(&payload).into()
    }

    pub fn session(env: Env, guest: Address) -> Option<Session> {
        env.storage().temporary().get(&Key::Session(guest))
    }

    pub fn event(env: Env, id: u32) -> Event {
        load(&env, id)
    }

    pub fn given(env: Env, id: u32, guest: Address) -> i128 {
        env.storage()
            .persistent()
            .get(&Key::Given(id, guest))
            .unwrap_or(0)
    }

    pub fn count(env: Env) -> u32 {
        env.storage().instance().get(&Key::Count).unwrap_or(0)
    }
}

mod test;
