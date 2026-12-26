#![cfg(test)]
extern crate std;

use super::*;
use ed25519_dalek::{Signer, SigningKey};
use soroban_sdk::{
    testutils::{Address as _, Ledger},
    BytesN,
    token::{StellarAssetClient, TokenClient},
    Address, Env, String,
};

struct T<'a> {
    env: Env,
    c: SprayClient<'a>,
    usd: TokenClient<'a>,
    host: Address,
    fee_to: Address,
    admin: Address,
}

fn setup<'a>(fee_bps: u32) -> T<'a> {
    let env = Env::default();
    env.mock_all_auths();
    let sac = env.register_stellar_asset_contract_v2(Address::generate(&env));
    let admin = Address::generate(&env);
    let fee_to = Address::generate(&env);
    let id = env.register(Spray, (admin.clone(), fee_to.clone(), fee_bps));
    T {
        c: SprayClient::new(&env, &id),
        usd: TokenClient::new(&env, &sac.address()),
        host: Address::generate(&env),
        fee_to,
        admin,
        env,
    }
}

fn s(env: &Env, v: &str) -> String {
    String::from_str(env, v)
}

fn guest(t: &T, bal: i128) -> Address {
    let g = Address::generate(&t.env);
    StellarAssetClient::new(&t.env, &t.usd.address).mint(&g, &bal);
    g
}

fn open(t: &T) -> u32 {
    t.c.open(
        &t.host,
        &t.usd.address,
        &s(&t.env, "Tolu & Dayo's Wedding"),
        &s(&t.env, "Wedding"),
        &s(&t.env, ""),
    )
}

fn err(e: Error) -> soroban_sdk::Error {
    soroban_sdk::Error::from_contract_error(e as u32)
}

#[test]
fn spray_pays_host_and_fee_directly() {
    let t = setup(100); // 1%
    let id = open(&t);
    let g = guest(&t, 10_000);
    let total = t.c.spray(&g, &id, &100, &5, &s(&t.env, "Aunty Bisi"), &s(&t.env, "GB"));
    assert_eq!(total, 500);
    assert_eq!(t.usd.balance(&t.host), 495);
    assert_eq!(t.usd.balance(&t.fee_to), 5);
    assert_eq!(t.usd.balance(&g), 9_500);
    assert_eq!(t.usd.balance(&t.c.address), 0);
}

#[test]
fn totals_and_unique_sprayers() {
    let t = setup(0);
    let id = open(&t);
    let a = guest(&t, 10_000);
    let b = guest(&t, 10_000);
    let n = s(&t.env, "x");
    let o = s(&t.env, "NG");
    t.c.spray(&a, &id, &100, &3, &n, &o);
    t.c.spray(&a, &id, &500, &1, &n, &o);
    t.c.spray(&b, &id, &100, &1, &n, &o);
    let ev = t.c.event(&id);
    assert_eq!(ev.total, 900);
    assert_eq!(ev.notes, 5);
    assert_eq!(ev.sprayers, 2);
    assert_eq!(t.c.given(&id, &a), 800);
    assert_eq!(t.usd.balance(&t.host), 900);
}

#[test]
fn closed_event_rejects_spray() {
    let t = setup(0);
    let id = open(&t);
    let g = guest(&t, 1_000);
    t.c.close(&id);
    let r = t.c.try_spray(&g, &id, &100, &1, &s(&t.env, "x"), &s(&t.env, "NG"));
    assert_eq!(r, Err(Ok(err(Error::Closed))));
}

#[test]
fn rejects_bad_input() {
    let t = setup(0);
    let id = open(&t);
    let g = guest(&t, 1_000_000);
    let n = s(&t.env, "x");
    let o = s(&t.env, "NG");
    assert_eq!(t.c.try_spray(&g, &id, &0, &1, &n, &o), Err(Ok(err(Error::BadNote))));
    assert_eq!(t.c.try_spray(&g, &id, &1, &0, &n, &o), Err(Ok(err(Error::BadCount))));
    assert_eq!(t.c.try_spray(&g, &id, &1, &201, &n, &o), Err(Ok(err(Error::BadCount))));
    assert_eq!(t.c.try_spray(&g, &id, &1, &1, &n, &s(&t.env, "NGA")), Err(Ok(err(Error::TooLong))));
    assert_eq!(t.c.try_spray(&g, &99, &1, &1, &n, &o), Err(Ok(err(Error::NotFound))));
}

#[test]
fn spray_beyond_balance_fails_and_changes_nothing() {
    let t = setup(0);
    let id = open(&t);
    let g = guest(&t, 50);
    assert!(t.c.try_spray(&g, &id, &100, &1, &s(&t.env, "x"), &s(&t.env, "NG")).is_err());
    assert_eq!(t.c.event(&id).total, 0);
    assert_eq!(t.usd.balance(&g), 50);
}

#[test]
fn fee_is_capped_and_admin_only_changes_it() {
    let t = setup(0);
    assert_eq!(t.c.try_set_fee(&t.fee_to, &501), Err(Ok(err(Error::BadFee))));
    t.c.set_fee(&t.fee_to, &250);
    assert_eq!(t.c.config().fee_bps, 250);
    assert_eq!(t.c.config().admin, t.admin);
}

#[test]
fn host_updates_stream() {
    let t = setup(0);
    let id = open(&t);
    t.c.set_stream(&id, &s(&t.env, "https://youtu.be/abc"));
    assert_eq!(t.c.event(&id).stream_url, s(&t.env, "https://youtu.be/abc"));
}

// ---------- sessions ----------

fn key(seed: u8) -> SigningKey {
    SigningKey::from_bytes(&[seed; 32])
}

fn start(t: &T, g: &Address, id: u32, k: &SigningKey, budget: i128, secs: u64) {
    let now = t.env.ledger().timestamp();
    t.c.start_session(
        g,
        &id,
        &BytesN::from_array(&t.env, &k.verifying_key().to_bytes()),
        &budget,
        &(now + secs),
        &s(&t.env, "Uncle Femi"),
        &s(&t.env, "US"),
    );
}

fn signed(t: &T, g: &Address, k: &SigningKey, nonce: u64, note: i128, count: u32) -> BytesN<64> {
    let msg = t.c.spray_message(g, &nonce, &note, &count);
    BytesN::from_array(&t.env, &k.sign(&msg.to_array()).to_bytes())
}

#[test]
fn session_sprays_from_budget_without_guest_auth() {
    let t = setup(100);
    let id = open(&t);
    let g = guest(&t, 10_000);
    let k = key(1);
    start(&t, &g, id, &k, 3_000, 3_600);
    assert_eq!(t.usd.allowance(&g, &t.c.address), 3_000);

    // From here on, only the session key signs.
    t.env.set_auths(&[]);
    let total = t.c.spray_signed(&g, &1_000, &2, &signed(&t, &g, &k, 0, 1_000, 2));
    assert_eq!(total, 2_000);
    assert_eq!(t.usd.balance(&t.host), 1_980);
    assert_eq!(t.usd.balance(&t.fee_to), 20);
    assert_eq!(t.usd.allowance(&g, &t.c.address), 1_000);
    assert_eq!(t.c.session(&g).unwrap().nonce, 1);
    let ev = t.c.event(&id);
    assert_eq!((ev.total, ev.notes, ev.sprayers), (2_000, 2, 1));
}

#[test]
fn session_replay_and_wrong_key_rejected() {
    let t = setup(0);
    let id = open(&t);
    let g = guest(&t, 10_000);
    let k = key(1);
    start(&t, &g, id, &k, 5_000, 3_600);
    t.env.set_auths(&[]);
    let sig = signed(&t, &g, &k, 0, 100, 1);
    t.c.spray_signed(&g, &100, &1, &sig);
    assert!(t.c.try_spray_signed(&g, &100, &1, &sig).is_err(), "replay");
    let other = signed(&t, &g, &key(2), 1, 100, 1);
    assert!(t.c.try_spray_signed(&g, &100, &1, &other).is_err(), "wrong key");
    // A signature for a different amount does not carry over.
    let small = signed(&t, &g, &k, 1, 100, 1);
    assert!(t.c.try_spray_signed(&g, &1_000, &1, &small).is_err(), "tampered amount");
    assert_eq!(t.c.event(&id).total, 100);
}

#[test]
fn session_cannot_exceed_budget() {
    let t = setup(0);
    let id = open(&t);
    let g = guest(&t, 10_000);
    let k = key(1);
    start(&t, &g, id, &k, 500, 3_600);
    t.env.set_auths(&[]);
    assert!(t.c.try_spray_signed(&g, &100, &6, &signed(&t, &g, &k, 0, 100, 6)).is_err());
    t.c.spray_signed(&g, &100, &5, &signed(&t, &g, &k, 0, 100, 5));
    assert_eq!(t.usd.balance(&g), 9_500);
    assert!(t.c.try_spray_signed(&g, &100, &1, &signed(&t, &g, &k, 1, 100, 1)).is_err());
}

#[test]
fn session_pays_only_its_own_celebration() {
    let t = setup(0);
    let id = open(&t);
    let g = guest(&t, 10_000);
    // A thief opens their own party.
    let thief = Address::generate(&t.env);
    t.c.open(&thief, &t.usd.address, &s(&t.env, "Fake"), &s(&t.env, "Party"), &s(&t.env, ""));
    let k = key(1);
    start(&t, &g, id, &k, 1_000, 3_600);
    t.env.set_auths(&[]);
    t.c.spray_signed(&g, &100, &1, &signed(&t, &g, &k, 0, 100, 1));
    assert_eq!(t.usd.balance(&t.host), 100);
    assert_eq!(t.usd.balance(&thief), 0);
}

#[test]
fn session_expires() {
    let t = setup(0);
    let id = open(&t);
    let g = guest(&t, 10_000);
    let k = key(1);
    start(&t, &g, id, &k, 1_000, 600);
    t.env.ledger().set_timestamp(t.env.ledger().timestamp() + 601);
    let r = t.c.try_spray_signed(&g, &100, &1, &signed(&t, &g, &k, 0, 100, 1));
    assert_eq!(r, Err(Ok(err(Error::SessionExpired))));
}

#[test]
fn session_rules() {
    let t = setup(0);
    let id = open(&t);
    let g = guest(&t, 10_000);
    let pk = BytesN::from_array(&t.env, &key(1).verifying_key().to_bytes());
    let now = t.env.ledger().timestamp();
    let n = s(&t.env, "x");
    let o = s(&t.env, "NG");
    assert_eq!(
        t.c.try_start_session(&g, &id, &pk, &100, &(now + 25 * 3600), &n, &o),
        Err(Ok(err(Error::BadExpiry)))
    );
    assert_eq!(
        t.c.try_start_session(&g, &id, &pk, &-1, &(now + 60), &n, &o),
        Err(Ok(err(Error::BadBudget)))
    );
    assert_eq!(
        t.c.try_spray_signed(&g, &1, &1, &BytesN::from_array(&t.env, &[0; 64])),
        Err(Ok(err(Error::NoSession)))
    );
    t.c.close(&id);
    assert_eq!(
        t.c.try_start_session(&g, &id, &pk, &100, &(now + 60), &n, &o),
        Err(Ok(err(Error::Closed)))
    );
}

#[test]
fn end_session_zeroes_allowance() {
    let t = setup(0);
    let id = open(&t);
    let g = guest(&t, 10_000);
    let k = key(1);
    start(&t, &g, id, &k, 1_000, 3_600);
    t.c.end_session(&g);
    assert_eq!(t.usd.allowance(&g, &t.c.address), 0);
    assert!(t.c.session(&g).is_none());
}
