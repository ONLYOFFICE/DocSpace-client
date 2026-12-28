# Design

No stashed design document is involved. The server is read at `5f7f6698f4` and not changed.

## Decisions

1. **The next pass is chosen by the outcome of the running one, not by the id of its key.** A caller that joins a run gets its outcome. When that is `key-changed` or `locked` and a recovery key is trusted at that moment, the caller starts a run of its own. This covers a changed key as well as the same key enabled again and a personal key unlocked again. The new run checks the trust and the decision itself, as every run does, so no consent is assumed.
2. **A failed settings read is "no key yet".** After a lost answer the same public key is sent again, which the server answers with 409 when it stored the key; the reads that follow go on by their schedule. Another key in the settings still ends the registration at once.
3. **Marks are dropped when returned access is announced.** Until then nothing on the page says that access was returned. The names are then read as when a list is loaded, and a file that still does not open is marked again.
4. **The announced state is compared too.** `RecoveryKeyManager.AnnounceAsync` sends the id and the state, written as the settings write it (`active`, `disabled`). Disabling and enabling keep the id. An announcement without a state is settled by the id, as before.
5. **The profile is read on the press when it is missing.** The dialog needs the name only, so the button is not tied to the first read. An error of that read is shown. A profile whose read failed is asked for again with the next list.
6. **The entry of the recovery key goes beside the shares of the members.** It still follows the uploader's own entry and is still a request of its own (decision 8 of `2026-12-14-private-rooms-recovery-key-coverage`). `StoreAcceptedFileKeysAsync` stores a first key per recipient and the read of the entries gives the caller only rows of their own, so neither request depends on the other. The upload ends when both ended, since the file key is erased then.
