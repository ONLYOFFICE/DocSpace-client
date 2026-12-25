# Design

No stashed design document is involved. The server was read at `fbb5cc4ba1`.

## Decision: compare the counts at the end of a room

`RecoveryKeyManager.GetRecoveryFilesAsync` and `GetRecoveryWrapsAsync` both filter by the id of the key the portal holds now. After a replacement the list of files of a room, or the entries of a batch already listed, come back shorter or empty, with status 200. The list of rooms was read before and names how many files were recoverable, so one comparison after the last batch of a room sees both cases. A check per batch would miss the empty list.

A room can also end short with the key unchanged: a file refused, an entry gone. The price is then one more read of the settings for that room, and the recovery goes on. Files whose entry holds the key of another file are counted on their own and cause no read.
