# Design

No stashed design document is involved. Nothing of the server is read or changed.

## Decision: read the names on the change of the state, not in the answer of the dialog

An issued file read while the key counts as changed is refused at once and is not asked about, because only the change dialog accepts such a key ("The dialog for an issued file accepts no changed recovery key"). Nothing waits for the answer, so something has to read the names again.

`RecoveryKeyTrust` already follows the state of the trust. It reads the names when that state goes from changed to trusted, which covers the answer in the dialog and an answer given on another page or device. The state is published after the pin is stored, so the names are read with the confirmed pin. The read is `recoverEncryptedFilenamesForCurrentView` of the files store, the one that runs when a list is loaded: it skips the names it knows, and it opens issued files in the usual way, so their entries are replaced as after a reload.
