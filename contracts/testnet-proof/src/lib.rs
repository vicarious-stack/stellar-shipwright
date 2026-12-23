//! Holds the two values Shipwright teaches with, so their bytes can be read back
//! from Stellar Testnet. There is no function to change or remove them.
#![no_std]

use soroban_sdk::{contract, contractimpl, symbol_short, vec, Env, IntoVal, String, Val, Vec};

/// Builds `["deck", [word]]` with Soroban strings.
fn nested(env: &Env, word: &str) -> Vec<Val> {
    let inner: Vec<String> = vec![env, String::from_str(env, word)];
    vec![
        env,
        String::from_str(env, "deck").into_val(env),
        inner.into_val(env),
    ]
}

#[contract]
pub struct ShipwrightProof;

#[contractimpl]
impl ShipwrightProof {
    pub fn __constructor(env: Env) {
        let storage = env.storage().persistent();
        storage.set(&symbol_short!("dock"), &nested(&env, "dock"));
        storage.set(&symbol_short!("docks"), &nested(&env, "docks"));
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use soroban_sdk::xdr::ToXdr;

    #[test]
    fn one_more_letter_costs_four_stored_bytes() {
        let env = Env::default();
        let contract = env.register(ShipwrightProof, ());
        env.as_contract(&contract, || {
            let storage = env.storage().persistent();
            let size = |key| {
                let value: Vec<Val> = storage.get(&key).unwrap();
                value.to_xdr(&env).len()
            };
            assert_eq!(size(symbol_short!("dock")), 48);
            assert_eq!(size(symbol_short!("docks")), 52);
        });
    }
}
