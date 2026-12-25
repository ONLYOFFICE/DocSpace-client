# Organization key for encrypted rooms: administrator guide

This guide is for administrators of a self-hosted portal. Read sections 1 and 2, and *Before you create the key*, first.

Four rules to remember:

- Anyone who has the 24 words and the stored data of the portal can open every file prepared for recovery.
- The words are shown only once. Nobody can show them again.
- Some actions cannot be undone. Read the boxes before the steps.
- After a restore from a portal backup, nobody can open the encrypted files that existed before. Not their members, and not you with the 24 words (section 9).

## Who does what

| Person | What they can do |
|---|---|
| Portal owner | Everything a recovery administrator can do. Only the owner can enable a disabled key, delete it at once, and delete the stored keys of a former key. |
| Recovery administrator | Create, replace and disable the key, carry files over, change the list of recovery administrators, return access, add members to encrypted rooms, assign room owners, check prepared files. |
| Other portal administrator | Sees the **Organization key** tab while the portal has an active key, but cannot manage it. |
| User | Sees the key's fingerprint in their profile and decides whether existing files are prepared for recovery. |

The **Organization key** tab is in **Settings**, under **Security**. It is there only on a self-hosted portal where encrypted rooms are available.

## 1. What the key is for

*Screen: **Settings**, **Security**, **Organization key**.*

Files in encrypted rooms are encrypted on the user's device. Each user opens them with a personal key. A user who loses it loses the files. With an organization key, a recovery administrator can return access.

Do not create the key if your organization needs files that only their members can ever read.

Words used in this guide:

| Word | Meaning |
|---|---|
| Personal key | A user's own encryption key, opened with their passphrase. |
| Recovery phrase | 24 words of one user. They restore that user's personal key only. |
| Organization key | Another 24 words, for the whole portal. The portal stores only its public half, never the words. |
| Fingerprint | A short code that identifies a key. It is not secret. |
| Stored key | A locked copy of one file's key, kept by the portal. |
| Prepared | A file that has a stored key for the organization key. |
| Carry over | Make stored keys for a new organization key from those of the former one. |
| Acting owner | A room owner whose account is neither disabled nor removed. |

Only prepared files can be recovered, and a prepared file can still fail, for example when its stored key is damaged (section 6).

### Limits

- Members and links keep their access as before. In addition, the words and the stored data (for example the database and file storage) open every prepared file, including earlier files if a user allowed it.
- The list of recovery administrators controls who acts through the portal and whose name is in the audit trail. It does not stop a person who has the words and the stored data.
- The portal creates the words. You cannot choose them.
- The words are not sent to the server or saved. They stay in memory only while an operation runs, and are then erased as well as a browser allows.
- The pages where you type the words come from your portal's server. The key cannot protect the words from changed code on those pages.
- Encryption protects files if the storage leaks to somebody who does not have the words, or if a server only looks at the data. It does not protect against a server that changes its answers.
- A browser accepts the first organization key it sees without a question, and a new device cannot prove that this key is the newest one. Only comparing the fingerprint and date outside the portal can show that it is right.
- When you return access, the server says which key belongs to the user. Only comparing the fingerprint with the user can show it. The portal does not check that you did.
- The portal stores who prepared a file. This is not proof of that, or of who wrote the file.
- A file that was never prepared cannot be recovered with the key.
- The document editor and the page behind an external link do not prepare files or ask about the key. Files added there may be prepared later, in the portal.
- Disabling or deleting the key takes nothing back from people who already opened a file with it.
- Replacing the key does not change the keys of the files. Whoever read a file's key with the old words keeps it.

## 2. The 24 words

*Screen: the **Write down the 24 words** step, and every dialog that asks for the words.*

Before you start:

- Decide who will keep the words. Keep them with people you trust.
- Decide where to keep them. Write them on paper and store them like your most important documents, for example in a safe. Keep a second copy in a second safe place.
- Do not send them by email or chat. Do not photograph them. Do not save them in an ordinary file.
- Use a trusted computer. Use a browser, or a browser profile, without any extensions. Make sure nobody can see or record your screen.

The portal cannot show the words again. If all copies are lost, you cannot return access with this key. See Lost words in section 7.

## Before you create the key

This list helps you prepare. It is not legal advice. Ask your lawyer or your data protection officer which rules apply to your organization.

- **Purpose and legal basis.** Write down why you need the key, who may use it and in which cases. In the European Union and in many other countries, you need a legal basis to open files of other people that contain personal data.
- **Tell people first.** Before the key exists, tell everyone who uses encrypted rooms: that there will be a key, which files it can open, who holds the words, when they are used, and whom to ask. The messages on the portal are short and do not replace this.
- **Rooms embedded in another site or app.** People who work there see no message, no question and no fingerprint, only descriptions of the rooms that mention a recovery key. Files they add are prepared all the same. Tell these people yourself, before you create the key.
- **Employees.** Find out whether you must inform or consult a works council or other representatives of your employees, or need their agreement.
- **Holders of the words.** Choose as few as you can. Agree in writing when they may use the words and that they keep what they see confidential. Keep your own record of every use: the audit trail does not see use of the words outside the portal.
- **If the words leak.** Decide now whom to call and who replaces the key (section 7). If personal data may be affected, you may have to report it within a short time. In the European Union, the supervisory authority must be told within 72 hours in many cases.

## 3. Create the key

*Screen: **Organization key** tab. Who: portal owner or recovery administrator.*

You need the password of your own portal account. Accounts that sign in through your organization (SSO or LDAP) usually have no password on the portal, and they cannot set one in the profile. Such an account cannot create, replace, disable, enable or delete the key, change the list of recovery administrators or delete damaged keys. The person who does this needs an account with a password: a recovery administrator, or the portal owner if there is nobody else yet. If the owner has no password, transfer the ownership to an account that has one before you start.

Before you create the key, settle the points of the section above, and make sure that the audit trail is on (section 10). Without it, nobody can see later who used the key.

1. Click **Create organization key**.
2. **Write down the 24 words**, in order. They are shown only now. If you reload or close the page before the last step, you must start again with new words.
3. Also write down the fingerprint shown under the words. Click **Next**.
4. In **Confirm the words**, type the words the page asks for. Click **Next**.
5. In **Confirm with your password**, enter your password. Click **Register key**.

You see "The organization key is registered." The portal owner and the people on the list of recovery administrators get an email, except the person who created the key.

The tab now shows **Recovery key fingerprint** and the date the key was created. Open the **Audit Trail**: it must have a new record about the key. If it does not, the audit trail is off.

### Give the fingerprint to users

Give users the fingerprint and the date *outside the portal*: on paper, in person, or through another channel you trust. Users compare them with what they see in their profile.

### What users see

- A one-time message with the fingerprint. Files they add from now on can also be opened by whoever holds the key.
- The dialog **Allow recovery of existing files?**, about files that are already in their encrypted rooms: **Allow recovery** or **Don't allow**.
- In their profile, under **Encryption**, the block **Organization recovery key**. After **Don't allow**, they can click **Review key** there once their own key is unlocked. Other members may still prepare files shared with them.

A new file is prepared when the person who adds it has unlocked their personal key and their browser trusts the organization key. Existing files are prepared by the browser of a member who can add files to the room and allowed recovery.

So tell users to sign in, open **Encrypted rooms**, unlock their key and answer the question.

## 4. Recovery administrators

*Screen: **Organization key** tab, section **Recovery administrators**. Who: portal owner or recovery administrator.*

The portal owner is always a recovery administrator. Up to 4 more people can be on the list. Only portal administrators can be added.

To add people:

1. Click **Add**.
2. Choose the people. Click **Select**.
3. In **Confirm with password**, enter your password. Click **Save**.

To remove a person, open the menu next to their name, click **Remove**, and confirm with your password.

The owner and everybody who is on the list after the change get an email, except the person who made the change.

A place on the list does not give the person the words. Hand over the words separately, to people you trust.

### When a recovery administrator leaves

A person who is disabled, removed, or no longer a portal administrator leaves the list automatically. The words they know still work.

1. If they are still on the list, remove them.
2. If they saw or had the words, follow the Exposed words list in section 7.
3. Give the new words to the remaining holders.

If they own encrypted rooms or hold files nobody else does, see Hand a room to a successor in section 5 before you disable their account.

If the portal gets a new owner, the new owner gets an email. The previous holders must hand over the words.

## 5. Return access to a user

*Screens: **Contacts**, **Members**; then the **Restore access** dialog. Who: portal owner or recovery administrator.*

Access is returned only to prepared files in rooms the user can still open as a member.

### First, try the user's own recovery phrase

A user who forgot their passphrase does not need you. In the unlock dialog they click **Forgot passphrase?**, or under **Encryption** in their profile **Use recovery phrase**. They enter their own recovery phrase. It is also 24 words, but it is not the organization key. Never give the organization words to a user.

> Warning: Reset key, under **Encryption**, deletes the user's personal key. They cannot open their encrypted files until access is returned. Files that are not prepared stay closed to them. Use it only when the passphrase and the recovery phrase are both lost.

You cannot see the number of returnable files before the reset: **Restore access** then says "This user has no files to return." For an estimate, look at the rooms of the user under **Encrypted rooms** on the **Organization key** tab.

### Steps

The user clicks **Reset key** and then **Create key** in their profile. Then you:

1. In the list of members, open the menu of the user and click **Restore access**.
2. Read how many files can be returned, and how many are not prepared.
3. Ask the user for the **Key fingerprint** shown in their profile. Ask in person or by phone, not through the portal.
4. Compare it with the fingerprint in the dialog. If they differ, stop. The files would be locked for somebody else's key.
5. Select **I compared the fingerprint with the user outside this workspace, and it is the same**. Click **Continue**.
6. Enter the 24 words of the organization key.
7. Wait for the result. Keep the page open. **Stop recovery** ends the run early.

The user gets no email, so tell them to open the room. When they open returned files on a device for the first time, they may see **Trust the organization key?**: they compare the fingerprint and click **Trust key**. If they can add files to the room, they also see "Your organization returned your access to files: N"; for other members the files just open. If a returned file does not open in the editor, open it from the file list first.

Other members of the user's rooms see **Security key changed**, because the user has a new personal key. They compare its fingerprint with the user outside the portal and click **Trust new key**. Until then their browsers do not share new files with the user.

The audit trail, while it is on, records the recovery. The record does not prevent it.

### Files still closed

- Not prepared: ask a member who can open them and add files to the room to allow recovery and unlock their key. Then run **Restore access** again. It takes the files not yet returned.
- Damaged stored key: delete it (section 6), let such a member prepare the file again, then run **Restore access** again.
- One file does not open: the user first checks whether another of their devices opens it, then clicks **Request access again** on it, which removes their stored key for that file on all their devices. Then return access again. If nobody could give the key again, the portal refuses and the key stays. It is not offered in archived rooms.

### Hand a room to a successor

*Screen: **Organization key** tab, list **Encrypted rooms**.*

Only prepared files reach the successor. Do this before you disable the leaver's account: disabling removes their file keys, so a file that only they could open and that is not prepared is lost. First ask them to unlock their key and allow recovery. The portal does not let you disable an owner of an encrypted room.

The successor needs their own personal key. Only a portal administrator or a room administrator can become an owner.

1. In the row of the room, open the menu and click **Add a member**.
2. Choose the person and the **Role**. Click **Add**.
3. Compare their **Key fingerprint** with the one in the dialog, outside the portal. Select **I compared the fingerprint with the user outside this workspace, and it is the same**.
4. Click **Continue** and enter the organization words.
5. In the same menu, click **Assign an owner**, choose the person, and click **Assign an owner**.

The portal refuses until the person holds the keys of all prepared files of the room. An acting previous owner stays in the room and gets an email: as a room manager, or as a content creator if their account is now of the **User** type. An acting owner also gets an email when you add a member. The room history records both. You can add yourself in the same way.

## 6. Check the words and the prepared files

*Screen: **Organization key** tab. Who: portal owner or recovery administrator.*

### Check the words

The tab shows "Check that you still have the 24 words." if nobody has confirmed them, or the last check is more than 180 days old.

1. Click **Check the secret**.
2. Enter the 24 words.

You see **These words belong to the organization key.** or **These words belong to another key.** Ask each holder to check their own copy regularly.

### How much is prepared

**Files prepared for recovery** shows prepared files out of all encrypted files, and how many are not checked yet. **Prepare all files** prepares the rooms where you can add files; you need your own unlocked personal key. Other rooms are listed below with their owners.

If the number of unprepared files does not go down:

- Nobody who can add files in the room has opened the portal, unlocked their key, trusted the organization key and allowed recovery. Ask the room owner.
- The room is archived. Restore it.
- Only people who cannot add files have the key of the file, or nobody has it.
- The preparing runs in the member's open page: ask them to keep it open for a while, in an up-to-date browser.

### Check the prepared files

A count of 0 not checked does not prove that every file can be recovered. Read the result of the check.

The check compares each stored key with the name in the header of its file. It does not read the content of the file, so a file that passed it can still fail if its content is damaged.

> Warning: **Delete damaged keys** cannot be undone. The files stay unprepared until a member who can open them, can add files to the room and allowed recovery opens the portal and unlocks their key.

1. In the **Encrypted rooms** section, click **Check prepared files**.
2. Enter the 24 words.
3. Wait. The dialog shows **Rooms checked: 2 of 5** (with your numbers). Keep the page open. If the check stops, start it again to go on.
4. Read the result: files whose stored key passed the check, files whose stored key does not open them, and files that could not be checked.
5. For damaged keys, you can click **Delete damaged keys** and confirm with your password. The owner gets an email if somebody else did it. The date of the last full check changes when every room was read and no damaged key is left. You do not need to start the check again.

## 7. Replace the key

*Screen: **Organization key** tab. Who: portal owner or recovery administrator; only the owner deletes the former stored keys.*

Replace the key when somebody who knew the words leaves, when the words may have leaked, or when they are lost.

A replacement does not change the keys of the files, so whoever already opened a file with the old words can still do so. It does not reach earlier copies of the database: the old words still open the files there. It protects only stored keys written afterwards.

### Choose the reason

| Choice | What happens |
|---|---|
| **Ordinary change: I have no reason to think that the present words are known to anyone who should not know them** | Files already returned to users keep opening on devices that trusted the former key, but not on new devices, until you return them again. |
| **Someone else may know the present words** | Returned files stay closed until you return them again, if their users have not opened them yet or cannot add files to the room. |

> Warning: the second choice cannot be taken back. Choose it unless you are sure that only trusted people know the words.

With both choices, prepared files stay with the former key until you carry them over, and you cannot disable or replace the key again until you finish.

### Replace

1. Click **Replace organization key**.
2. Choose the reason. Click **Next**.
3. Write down the 24 new words (section 2). Click **Next**.
4. Confirm the words. Click **Next**.
5. Enter your password. Click **Register key**.

The portal owner and the recovery administrators get an email, except the person who replaced the key. Give users the new fingerprint and date outside the portal. If no files were prepared with the old key, you are done. Otherwise the tab shows **The change of the key is not finished**.

### Exposed words: today, in this order

If the tab already shows **The change of the key is not finished**, finish that change first: the key cannot be replaced until then.

1. Remove the person from the list of recovery administrators (section 4).
2. Replace the key and choose **Someone else may know the present words**.
3. Carry files over. You need the former words, even though others know them. This is expected.
4. Run **Check prepared files** with the new words.
5. The portal owner deletes the former stored keys.
6. Return access to each person under **Returned files that rest on a former key**.

### Carry files over

1. Click **Carry files over**.
2. Enter the 24 words of the former key.
3. Enter the 24 words of the new key.
4. Keep the page open until all rooms are done, archived ones included. If some rooms are not finished, run it again. Carrying over deletes nothing and returns access to nobody.

### Lost words

You cannot carry files over. Choose the second reason if somebody could find the lost words.

1. Restore archived rooms first. Their files cannot be prepared while archived.
2. Replace the key.
3. Ask members of every encrypted room to open the portal, unlock their key, trust the new key and allow recovery. Their browsers prepare the files again.

Do not delete the former stored keys while the former words may still be found: with them you can still carry files over. A file that nobody above can open stays on the former key.

### Finish the change

> Warning: **Delete former stored keys** cannot be undone. Files still prepared with the former key only are no longer prepared: they cannot be recovered unless a member who holds their key prepares them again. And the former words can no longer be used to carry over or return access.

1. Check that the tab shows **Files prepared with the former key only: 0**, or accept the loss.
2. Run **Check prepared files** with the new words.
3. The portal owner clicks **Delete former stored keys**. If the dialog says "Prepared files not checked yet: N", close it and run the check first: a damaged stored key found later can no longer be made again from the former one.
4. The owner enters their password and clicks **Delete**.

### When users see Recovery key changed

The dialog has **Trust new key** and **Don't trust**. Until a user trusts the new key, their browser does not prepare files with it.

- The user compares the new fingerprint with the one you gave them outside the portal. If it does not match, they click **Don't trust** and tell you. They can change the answer later with **Review key**, in their profile or in an encrypted room.
- You compare it with your own record and with the **Organization key** tab. If nobody you know made a change, look in the **Audit Trail** and ask the owner and your server administrator. Tell users not to trust the key until you know why it changed.
- If the dialog says "Your organization already replaced this key before", the key is an old one that came back, for example after a restore from an older copy. Tell users not to trust it, unless you restored the copy yourself and know that the words of that key are safe.

If the old key was replaced with the reason **Someone else may know the present words**, browsers that know this do not ask at all. They refuse the key, do not prepare files with it, and show **Recovery key not accepted** in encrypted rooms. Replace the key.

## 8. Disable and delete the key

*Screen: **Organization key** tab.*

> Warning: **Disable key** starts a countdown. On the date shown, the portal deletes the key and all its stored keys. This cannot be undone. A recovery administrator can start the countdown, but only the portal owner can stop it, before the date. If the owner is away until then, the keys are deleted. A new owner, if the portal gets one in time, can enable the key.

### Disable

Who: portal owner or recovery administrator.

1. Click **Disable key**.
2. Read the deletion date. The default delay is 7 days; your server administrator can set another one.
3. Enter your password. Click **Disable key**.

While the key is disabled, new files are not prepared and you cannot return access. Files returned earlier still open. Files somebody already opened with the key stay readable to them. Until the key is deleted, its words still open the files prepared before, so the texts in encrypted rooms go on naming the key.

The owner and the recovery administrators get an email (except the person who disabled it). The owner gets another about 24 hours before the deletion. With a delay shorter than a day, do not rely on it.

### Take it back

Who: portal owner only, before the date.

1. Click **Enable key**.
2. Enter your password. Click **Enable key**.

The key and all its stored keys are back. Files added while it was disabled are prepared later by members' browsers.

### Delete at once

Who: portal owner only.

> Warning: this cannot be undone. All stored keys are deleted. Returned files then open only on devices that already trust this key, if their users have not opened them yet or cannot add files to the room. The same happens when the portal deletes the key on the date shown.

1. On a disabled key, click **Delete now**.
2. Enter your password. Click **Delete now**.

Then you can create a new key. Older files are covered again only when members' browsers prepare them.

## 9. Backups

There are two kinds of backup, and only a full copy made by your server administrator keeps encrypted files readable. A portal backup, made in the portal, does not.

> Warning: a portal backup does not contain the users' personal keys or the stored keys of files. After a restore from it, the encrypted files that existed before are there, but nobody can open them: not their members, and not the holder of the 24 words. Users create new personal keys. Only files added after the restore can be opened and recovered. The organization key and its words stay the same as in the backup.
>
> After such a restore nobody can sign in with their old password: every user gets an email with a link to set a new one.

A full copy must contain all of this, taken at the same moment:

- the whole database, including the users' personal keys and the stored keys of files;
- the file storage;
- the server configuration, including its machine key. The users' keys in the database are encrypted with it.

> Warning: with another machine key, nobody can sign in with their password, and users who had a personal key see **No key**. Stop there and put the right machine key back. A user who creates a new personal key in this state replaces the old one for good.

Protect a full copy like the portal itself. It holds what you later replaced or deleted, and the old words still work on it. If you restore an older copy, later changes are gone, including changes of the organization key. Users may see **Recovery key changed**; tell them which fingerprint is right. If the copy brings back a key whose words others may know, replace it at once (section 7).

Test your restore before you need it.

## 10. Special cases

### Archived rooms

No new members, and no preparing. You can return access to a present member (room menu, **Restore access**) and assign one as owner. Carrying over includes them.

### Rooms whose owner is disabled or removed

The list marks them **Owner disabled or removed**. Add a successor and assign them as owner (section 5).

### Older versions of the app

An app, or a page opened before the portal was updated, may not know about the organization key. Files added there are not prepared until a member's up-to-date browser prepares them, and returned files may not open: the list shows a code in place of their names. Ask users to reload the page or use the up-to-date web portal.

### Quick help

| Problem | Check |
|---|---|
| No **Organization key** tab | Self-hosted portal with encrypted rooms turned on. You are the owner or a recovery administrator. Other portal administrators see it only while the key is active. |
| No **Restore access** in a member's menu | The key is active, you are a recovery administrator, and the user's account is active. |
| "The recovery phrase is incorrect." | A word is wrong or in the wrong order. |
| Words do not belong to the key | They are former words, or a user's recovery phrase. |
| A run does not finish | Keep the page open and start it again. It takes what is left. |
| Wrong password | Use the password of your own portal account, not the one you use to sign in through your organization. SSO or LDAP accounts usually have none: see section 3. |
| "Too many attempts" | Nothing was changed. After 5 wrong passwords within 60 seconds, attempts are refused for 60 seconds. The sign-in settings of the portal can make these limits stricter, not looser. Wait and try again. |

### Audit trail

*Screen: **Settings**, **Security**, **Audit Trail**.*

It records, among other things: creating, replacing, disabling, enabling and deleting the key; changes of the list; returning access; adding members and assigning owners with the key; checks and reads of stored keys; deleting stored keys; and wrong passwords. It shows what happened through the portal, not what somebody does with the words and a copy of the data.

Records are made only while the audit trail is on. This is a setting of the server, not of the portal: `messaging:enabled`, that is `enabled` in the section `messaging` of `appsettings.json`. It is on when the value is `"true"`, as in the configuration that comes with the server. With any other value, or without the setting, nothing is recorded, the portal does not warn you, and the missing records cannot be added later.

To check it:

1. Ask your server administrator for the value of the setting.
2. Do something the audit trail records, for example add a person to the list of recovery administrators, and look for the new record in the **Audit Trail**.

Repeat the check after an update of the server or a change of its configuration.
