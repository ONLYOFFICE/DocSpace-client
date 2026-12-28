# Design

No stashed design document is involved. The server is read at `5f7f6698f4` and not changed.

## Decisions

1. **The pass is counted per consent.** The mark that a pass ran for a key is dropped when the user declines existing files, besides the lock and the end of the key. An empty state in between two decisions of trust does not drop it, so nothing runs twice on its own.
2. **The panel of the change remembers the key it was opened for.** It closes when the settings carry another key, no key, or that key in a state other than active. The key made by the panel itself is told by its fingerprint and the running request, as before.
3. **An open dialog holds the key it was opened with.** A section of the tab stays mounted, over the key it was given, while one of its dialogs is open. The operation inside still checks the trust and the state before every write, so holding the section keeps the result on the screen and allows nothing.
4. **The wait for trust has a limit of five seconds.** The entry of the recovery key goes beside the shares of the members, so the wait delays only the end of an upload that finished during the decision. After the limit no entry is written, and the file stays in the report of the room. Without a decision running nothing is waited for.
5. **An announcement is also settled by the absence of a key the page held.** A page that never held the announced id goes on reading: the settings may simply not show it yet.
6. **Settings reads are numbered when they start.** The refresh and the announced reads share one count; an answer is applied only when no later read was applied before it.
7. **A confirmation made elsewhere ends the question.** The device's pin store is shared by the tabs of a browser, and a stored record is announced to every page of the user. When the pin of the asked key is confirmed after such an announcement, the dialog is answered as trusted and nothing is written a second time.
8. **An issued entry replaced by the user's own needs no check of the header.** The entry of the user was made from the entry of the recovery key, so both hold the same file key: writing it again under the user's name changes neither what opens nor what is prepared.
9. **Series of announcements.** The missing keys of the shown room are read one second after the first announcement of a series, one request at a time. An announcement that comes during a request leads to one more.
