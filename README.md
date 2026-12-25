# Nyaya Saathi source changes

These are three distinct sets of development changes. Restore each set on a separate checkout of its corresponding base. The example screenshots contain fictional scenarios.

## Restoring the changes

| Source folder | Base revision | Local revision before uncommitted edits |
|---|---|---|
| `demo` | `976a820006795a967e86984859c9ba9a52d25b84` | `ce0db3938b1ef06fd77e51cfdde103c747928282` |
| `node` | `d8a9d8c6c42a65aec027cff874bb72ba127d41d5` | `152fb247030dd755177e6c08c147bfb7a9ba905a` |
| `guidance` | `3ceb2330ebe06ea68bd5cf87cbe1d01bff2aa685` | `3ceb2330ebe06ea68bd5cf87cbe1d01bff2aa685` |

Copy the contents of each source folder over a clean checkout of its base to reproduce the final source files. For the guidance sandbox, also remove `apps/android/src/main/assets/coverage-scale-cards.json` in that checkout. Its deletion was part of the local change. The source folders include edits that had not been committed.

## Development history

The numbered patches preserve the sequence of source edits for the demo and Node toolchain. Use them in order on the corresponding base if you need intermediate changes. The source folders already include these edits. The experimental patches are independent work from development branches and some are alternate versions of the same change. Use the matching parent listed below for each one.

This is a source backup. Approval records and business planning material remain outside this public branch. Keep the approval process and release checks in the original project.

| Patch | Original revision | Parent |
|---|---|---|
| [patches/demo/01-b5ffd3e6e.patch](patches/demo/01-b5ffd3e6e.patch) | `b5ffd3e6e2c5d8e69e8e8218383e76d8556d25b5` | `976a820006795a967e86984859c9ba9a52d25b84` |
| [patches/demo/02-558621854.patch](patches/demo/02-558621854.patch) | `558621854c535681da5d585f9e2b86edd847c52e` | `b5ffd3e6e2c5d8e69e8e8218383e76d8556d25b5` |
| [patches/demo/03-ce0db3938.patch](patches/demo/03-ce0db3938.patch) | `ce0db3938b1ef06fd77e51cfdde103c747928282` | `558621854c535681da5d585f9e2b86edd847c52e` |
| [patches/experiments/01-3eda6f6bd.patch](patches/experiments/01-3eda6f6bd.patch) | `3eda6f6bde0419a932b815be554bb137003b322c` | `56998bacc67f54292ce092b4ade9280390cd4508` |
| [patches/experiments/02-dd1713b95.patch](patches/experiments/02-dd1713b95.patch) | `dd1713b9571fd9bcd02f43e2e78c31fc32fd54c7` | `56998bacc67f54292ce092b4ade9280390cd4508` |
| [patches/experiments/03-07477c2e1.patch](patches/experiments/03-07477c2e1.patch) | `07477c2e129f9b733c987315d0bed3330de9dd92` | `56998bacc67f54292ce092b4ade9280390cd4508` |
| [patches/experiments/04-4398e648e.patch](patches/experiments/04-4398e648e.patch) | `4398e648ea576244846d1dd63342f67acc6284cc` | `d2b94b121eda1dac6fcac7751d5a2e6e060121e4` |
| [patches/experiments/05-56524c6ff.patch](patches/experiments/05-56524c6ff.patch) | `56524c6ffeaea9249e0c3e288c62d33043e95bac` | `d2b94b121eda1dac6fcac7751d5a2e6e060121e4` |
| [patches/experiments/06-432c89495.patch](patches/experiments/06-432c89495.patch) | `432c8949549c8176dd036d9112f7c1d2d2e6ed8f` | `56524c6ffeaea9249e0c3e288c62d33043e95bac` |
| [patches/experiments/07-0980129fe.patch](patches/experiments/07-0980129fe.patch) | `0980129fea3da7f29936d3d2006d8232e8f7c405` | `432c8949549c8176dd036d9112f7c1d2d2e6ed8f` |
| [patches/experiments/08-f9d1d2743.patch](patches/experiments/08-f9d1d2743.patch) | `f9d1d27433b015b31a0c9eaae16d4cba078417d0` | `d2b94b121eda1dac6fcac7751d5a2e6e060121e4` |
| [patches/experiments/09-616ecda2e.patch](patches/experiments/09-616ecda2e.patch) | `616ecda2e80a40e469097288ed4436b32259ac55` | `0980129fea3da7f29936d3d2006d8232e8f7c405` |
| [patches/experiments/10-9a8547873.patch](patches/experiments/10-9a8547873.patch) | `9a854787304f4dde70514ee96eab657e737afda3` | `d8a9d8c6c42a65aec027cff874bb72ba127d41d5` |
| [patches/experiments/11-a5eb38240.patch](patches/experiments/11-a5eb38240.patch) | `a5eb38240502869935f7785098ea205bf4b128de` | `d8a9d8c6c42a65aec027cff874bb72ba127d41d5` |
| [patches/experiments/12-85698b9eb.patch](patches/experiments/12-85698b9eb.patch) | `85698b9eb6224c22178d155158c962f930d72669` | `d8a9d8c6c42a65aec027cff874bb72ba127d41d5` |
| [patches/experiments/13-d892684ba.patch](patches/experiments/13-d892684ba.patch) | `d892684babb1fbecf3165f1b311b86278df75dff` | `a5eb38240502869935f7785098ea205bf4b128de` |
| [patches/experiments/14-bd0d8f55e.patch](patches/experiments/14-bd0d8f55e.patch) | `bd0d8f55eb433a9fa9634a44a68a70fa08237d1d` | `e17c546ee9408293007e4d5de8dedb0ab90a2684` |
| [patches/node/01-786a67e1c.patch](patches/node/01-786a67e1c.patch) | `786a67e1c5f605e28e028cb669efe599bf20df0f` | `d8a9d8c6c42a65aec027cff874bb72ba127d41d5` |
| [patches/node/02-bbd83c867.patch](patches/node/02-bbd83c867.patch) | `bbd83c86798efaee43063b1b96bd3d0ecb273df6` | `786a67e1c5f605e28e028cb669efe599bf20df0f` |
| [patches/node/03-ed448d998.patch](patches/node/03-ed448d998.patch) | `ed448d9980b9bfdf7c11fc15c0d03016ec63508e` | `bbd83c86798efaee43063b1b96bd3d0ecb273df6` |
| [patches/node/04-7e960212e.patch](patches/node/04-7e960212e.patch) | `7e960212e06753b028bcbe82077eab214576a4fb` | `ed448d9980b9bfdf7c11fc15c0d03016ec63508e` |
| [patches/node/05-bea50162d.patch](patches/node/05-bea50162d.patch) | `bea50162dee6ccbc8820731d3ea392e8576afa2c` | `7e960212e06753b028bcbe82077eab214576a4fb` |
| [patches/node/06-4cc3e7d96.patch](patches/node/06-4cc3e7d96.patch) | `4cc3e7d96f7e6588ae370dd5a8a63933c5609069` | `bea50162dee6ccbc8820731d3ea392e8576afa2c` |
| [patches/node/07-3a9d80908.patch](patches/node/07-3a9d80908.patch) | `3a9d809081f5c54242796d6b52ee2b820be1fd27` | `4cc3e7d96f7e6588ae370dd5a8a63933c5609069` |
| [patches/node/08-152fb2470.patch](patches/node/08-152fb2470.patch) | `152fb247030dd755177e6c08c147bfb7a9ba905a` | `3a9d809081f5c54242796d6b52ee2b820be1fd27` |
