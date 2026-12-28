# Design

A counter of presses in `OrganizationKeyIssued`: an answer whose number is not the latest is dropped, with its error. The dialog takes the id of the person as its React key, so the comparison of the fingerprint, the keys and the step never pass from one person to another. Blocking the other buttons while a profile is read was not taken: one slow answer would hold the whole list.
