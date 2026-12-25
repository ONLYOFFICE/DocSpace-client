# Review of the recovery key: brief for the cryptographer

What is asked: a decision on **one question** (section 2) and a look at the
constructions of section 3. They cannot be altered once a customer has created a
key without a second pass over all of that customer's files. No customer has one yet.

**Answered on 2026-12-24: (a), the format stays as it is.** The outcome is in `design.md`,
decision 6. The text below is the brief as it was asked.

Two preliminary reviews of the code against the RFCs were done on 2026-12-23 by AI
agents that took no part in the work. They are preparation, not an approval; section 4
says what they checked, so that you can repeat or skip it.

## 1. The system in short

Files of a private room are encrypted in the browser. Each file has a random
256-bit key (DEK). The server stores one wrap of the DEK for every reader, made for
the reader's X25519 public key.

A self-hosted portal may add an organization recovery key. Its private half is
derived from 24 words that only people hold; the server has the public half. Browsers
of members then store one more wrap of each DEK, for the recovery key. An
administrator with the words can later open that wrap and wrap the DEK for a user who
lost their own key. The administrator cannot start before confirming that they compared
the fingerprint of the user's new key with the user. This and the user's own comparison
of the organization's fingerprint are the protection against a substituted key.

The encryption protects against a leak of the storage and against a server that only
watches. It does not claim to protect against a server that changes its answers.

## 2. The question

> The wrap for the recovery key is HPKE in **base mode**: the sender is not
> authenticated, and the maker written into the wrap is a claim. A wrong DEK is found
> at recovery, when the encrypted name in the header of the file does not open with it.
> Is this acceptable for a format that cannot be changed without a second pass over
> all files?

- **(a) Accept as it is.** Recommended. The public keys of the makers come from the
  same server, so authenticating them gains little against that server. A member who
  may write a wrap may also write the file. During a change of the key a recovery
  administrator who holds both sets of words writes wraps too, and need not be a
  member of the room.
- **(b) A new version of the wrap that authenticates the maker.** Needs a rule for
  makers who have left or replaced their key.

What (a) leaves open: a server that substitutes both the file and its wrap gets a
recovery to hand its own DEK to the user, as an entry issued by the organization. It does
not learn the earlier content, whose DEK it never had. A file keeps its DEK through its
versions, so what the user writes into that file afterwards is open to it. An active
server is outside the model, see section 1.

Both preliminary reviews recommend (a). The second one adds that mode auth would not hold
against a holder of the words: "sender authentication cannot be expected to hold in the
Auth mode if the recipient private key skR is compromised" (RFC 9180, 9.1.1).

## 3. The constructions

### Key pair from the 24 words

```
entropy  = 32 bytes from the browser's CSPRNG
words    = BIP-39, English list, 24 words (8 bits of checksum)
input    = NFKD, trimmed, lower case, split at white space; list and checksum checked
ikm      = HKDF-SHA-256(IKM = entropy, salt = "", info = "docspace-recovery-key-v1", L = 32)
(sk, pk) = DeriveKeyPair(ikm), RFC 9180 7.1.3, DHKEM(X25519, HKDF-SHA-256)
```

The PBKDF2 seed of BIP-39 is not used on purpose: the entropy is 256 random bits, and
the portal never accepts words chosen by a person. There is no salt per portal for the
same reason. The fingerprint is SHA-256 of `pk`, shown in full.

### Wrap for the recovery key, version 3, 102 bytes

```
"HPKE" | 0x03 | 0x01 | enc (32) | maker id (16) | ciphertext and tag (48)

mode  = base;  suite = DHKEM(X25519, HKDF-SHA-256), HKDF-SHA-256, AES-256-GCM
aad   = ""
info  = "docspace-dek-wrap-v3" | 0x01 | maker id (16) | recovery key id (16) | file id (u64, big endian)
```

One context seals one DEK. The version of the file is not bound: a file keeps its DEK
through its versions. The wraps of members have version 2, mode auth and another label;
a parser accepts exactly the version it expects.

### Entry issued by the organization, version 2, 102 bytes

A recovery opens the version 3 wrap and wraps the DEK for the user. The same key pair
from the words is then the **sender**:

```
"HPKE" | 0x02 | 0x01 | enc (32) | recovery key id (16) | ciphertext and tag (48)

mode  = auth, skS = sk of the recovery key;  suite and aad as above
info  = "docspace-dek-wrap-v2" | 0x01 | recovery key id (16) | user id (16) | file id (u64, big endian)
```

So one X25519 key pair is the recipient in base mode and the sender in auth mode. The
two uses differ in the mode, the label and the version byte. The user opens such an
entry only with the public key pinned and confirmed on the device.

RFC 9180, 9.2.3, allows one key pair in several modes and says that there is no formal
proof for it. Please confirm that this is enough. If it is not, a second pair is derived
from the same words under another label. That is cheapest before the first portal creates
a key. Later it needs no second pass over the files, because version 3 wraps stay
addressed to the recipient key, but it needs a change of the server and a new comparison
of the fingerprint by every user.

### Trust record, 191 bytes

What a user knows of the recovery key, stored on the server for the user's other
devices and sealed to the user's own key pair:

```
wrap (102) | iv (12) | AES-256-GCM(key, iv, record (61), aad = wrap) with tag (16)

key     = 32 random bytes, new for every write
wrap    = version 2, mode auth, sender and recipient both the user
info    = "docspace-recovery-pin-v1" | 0x01 | user id (16) | user id (16) | user id (16)
record  = version 0x02 | decision | notice shown | origin | 0x00 |
          time of writing (u64) | recovery key id (16) | public key of the recovery key (32)
```

The server cannot read or make a record. It can withhold one or give back an earlier
one: the devices compare the time of writing, and a device with no pin of its own has
nothing to compare with.

### Implementation

`@hpke/core` 1.9.0 and `@hpke/dhkem-x25519` 1.8.0. X25519 runs in JavaScript with
BigInt in every browser, so its timing is not constant. The code zeroes the byte arrays
it holds itself: those of the derivation at once, the private half when the recovery
ends, is stopped or the page is left. It is not all: every wrap and unwrap hands the
library a copy of the private half, and these copies, like the BigInt values made of
them, are left to the garbage collector.

## 4. Checked in the preliminary reviews

| Subject | Result | How |
|---|---|---|
| Word list | Equal to the official English list | SHA-256 of the file |
| Derivation | The published key of the test is reproduced | A second implementation in Python, its X25519 checked with RFC 7748 6.1 |
| Entropy of `ikm` | Meets RFC 9180 7.1.3 | Text of the RFC |
| Version 3 wrap | The fixed sample opens to the expected DEK | Key schedule of RFC 9180 written out in Python |
| All values of section 6 | Reproduced again | A third implementation, on `node:crypto` only |
| Public keys of low order | An all-zero shared secret is refused, RFC 9180 7.1.4; the server refuses such a recovery key too | Code; `hpke.test.ts`, "Public key of low order" for the refusal in the browser |
| Mixing versions 2 and 3 | Fails: version byte, mode and label differ | Code and tests |
| A device that sees the key for the first time | Cannot tell the latest key; an accepted limit | Main spec, section 5 |
| Two keys during a change | New wraps go to the current key only; an accepted limit for the rest | Main spec, section 5 |

Not covered: the encryption of file contents, the envelope of the personal key
(Argon2id), side channels, the server's access checks. The first two and the last
belong to the penetration test.

## 5. Accepted limits

In `openspec/specs/private-rooms/encryption-core/spec.md` and, added by this change, in
`specs/private-rooms/encryption-core/spec.md` beside this file. The ones that matter here:

- The words with a copy of the database and the storage open every covered file,
  whoever is on the list of administrators.
- A recovery key the server presents to a browser that has seen none is pinned without a
  question. The fingerprint compared outside the portal is the only check.
- Replacing the recovery key does not change the DEKs. Former wraps, in the database until
  they are deleted and in every earlier copy of it, open with the former words.
- The page on which the words are typed is delivered by the server.

Two more, added to the delta with the answer. A passed check of the prepared files compares an
entry with the name in the header of its file and proves nothing about the content. And there is no protection against a quantum computer. X25519
gives none, one recovery key opens every covered file, and the wraps are in the database
and in every copy of it. The version and suite bytes of the wrap leave room for another
suite later.

## 6. Test vectors

Derivation. Entropy: 32 bytes `7f`; words: "legal winner thank year wave sausage worth
useful legal winner thank year wave sausage worth useful legal winner thank year wave
sausage worth title".

```
ikm          6cb6b82ed470f5367c4e7e4ad8ecf1c3e2dd41b98a04c7e27a5f8ecccebf71d6
sk           dbca00714817ffa9ad6cb3c4f66d66757583027a68bee1846c1c2af3246c6918
pk           71b695224c645ca02105db6fb8d1e382b2fc0c12763c0909366045f432e5e314
fingerprint  AA3F109370032736B8407DC5929660D33368AF3163441C9F34385E97BC4FF84F
```

Version 3 wrap. The key pair of the recipient is DeriveKeyPair of 32 bytes `11`; the DEK
is 32 bytes `33`.

```
maker id         0a1b2c3d-4e5f-4061-8293-a4b5c6d7e8f9
recovery key id  f0e1d2c3-b4a5-4697-8879-6a5b4c3d2e1f
file id          0x0102030405
wrap (Base64)    SFBLRQMBeLmQoT+1A2q3COhPoTycYFotsjeey+2tWYCtssODNisKGyw9Tl9AYYKTpLXG1+j54GOC
                 NEgXE4U1S6ebreUPwbLlUQsUef68apRURusTjbAmUZZ2ow/clh47oqCxsqcT
AEAD key         eb4c4322f34954407f3479214481f23c278ca174fc6eaca7221c4ae1c2cd5cb4
nonce            97616b0e9673155be162489c
```

`pk` and the wrap are asserted by the unit tests; `ikm`, `sk`, the AEAD key and the nonce
come from the second implementation, which arrives at the same `pk` and DEK. The tests, in
`packages/shared/services/encryption/__tests__/`:

| Test | Covers |
|---|---|
| `recovery-key.test.ts`, "BIP-39: words to entropy and entropy to words" | published vectors, both directions |
| `recovery-key.test.ts`, "RFC 5869 A.1 to A.3: HKDF-SHA256" | HKDF |
| `recovery-key.test.ts`, "RFC 9180 A.1.1: DeriveKeyPair of DHKEM(X25519, HKDF-SHA256)" | DeriveKeyPair |
| `recovery-key.test.ts`, "Known answer" | words to `pk` |
| `wire-format.test.ts`, "locks the byte layout and the base-mode info of 61 bytes" | layout and info |
| `wire-format.test.ts`, "a fixed sample made by wrapDekForRecoveryKey opens" | the wrap above |

Code: `recovery.ts`, `recovery-session.ts` and `hpke.ts` in `packages/shared/services/encryption/`.
