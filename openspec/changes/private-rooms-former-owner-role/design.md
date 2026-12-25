# Design

No stashed design document is involved. Both statements were read in the source of `../server` at `fbb5cc4ba1`; the behaviour came with `4b1f1e1a55`.

## Decision 1: the confirmation names no role

`FileStorageService.AssignRecoveryRoomOwnerAsync` gives the former owner `FileShare.ContentCreator` when `userManager.IsUserAsync` holds for them and `FileShare.RoomManager` otherwise. The confirmation could name the role by the type of the account. The administrator decides nothing by it, the email of the server says only that the former owner stays in the room, and a second text would have to follow every later change of the rule. So the text names what is always true: the owner stays and gets an email.

## Decision 2: the mocks follow the server

- `PUT recoveryKey/rooms/{roomId}/owner`: the role of the former owner by their type.
- `PUT recoveryKey/verified`: `RecoveryKeyManager.SetVerifiedAsync` returns the record as it is when `VerifiedOn >= startedOn`, and `SetTimeAsync` then stores, records and announces nothing. The mock adds its audit event only when it stores the time.
