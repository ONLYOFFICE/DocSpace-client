# Translation audit

Every string of the web client was reviewed on 2026-12-24 (branch `release/v4.1.0`):
5461 keys in English and 31 translations. Reviewers were AI agents: one settled the
terms of a language, six read all its strings, another re-checked every finding.
No locale file was changed. Native speakers have not confirmed the findings.

## Where to start

1. **Fix the English first.** Three messages say "account" where the whole
   workspace was deactivated, reactivated or deleted (`Confirm:SuccessDeactivate`,
   `SuccessReactivate`, `SuccessRemoved`), and all 31 translations repeat it.
   `BackupCodesDialog:BackupCodesSecondDescription` says one code is valid instead
   of the whole set. A changed English string has to be translated again anyway.
2. **Then the critical findings** on the language pages. Most common: disabling an
   account is described as deleting it (about 29 languages); buttons and
   labels say the opposite or name another object; text is garbled.
3. **Then stale strings**: the dashboard installation steps (`Common:DashboardInstall*`)
   and `Common:ChooseYourCountryDescription`, which still asks for a language in
   all 31 translations.
4. **Then terminology**, one language at a time, after the choices below are made.

## Decisions needed

- **Settled terms.** The reviewers chose one term where the interface uses several
  (room, folder, file, plan, quota, top up, plugin and add-on). The choice is in
  `state/<lang>/terms.json`. A native speaker should confirm it before a bulk change,
  above all for `hy-AM`, `pt` and `az`, where many minor findings come from replacing one
  term with another. New terms were proposed for `tr` (add-on), `nl` (room manager)
  and `el-GR` (add-on, manager).
- **Albanian**: the glossary writes "AI", nearly all strings write "IA".
- **Russian**: "ё" and "е" are mixed; pick one.
- **English**: the number of DocsConnect connectors is 40+ in one place and 50+ in
  another; guillemets are used instead of quotation marks in 20 `Common` strings.
- **Rewritten descriptions**: the new English texts for two LDAP subtitles and the NPM
  description were written by a reviewer and need a product check.

## Limits

- The review is thorough but not exhaustive. When a term is wrong in dozens of long
  strings, some reviewers reported only labels and short messages.
  The notes on the language pages name such cases.
- The second review rejected only 55 of 29,793 findings and corrected 1,252
  suggestions. Expect some matters of taste among the minor findings.
- Do not run `apply-spell-check-fixes.js --all` over these findings unread: it
  replaces strings without a human look.

## Results by language

| Language | Name | Units reviewed | Second review | Critical | Major | Minor | Total |
|---|---|---|---|---|---|---|---|
| [ar-SA](languages/ar-SA.md) | Arabic (Saudi Arabia) | 6/6 | yes | 26 | 359 | 630 | 1015 |
| [az](languages/az.md) | Azerbaijani | 6/6 | yes | 43 | 482 | 681 | 1206 |
| [bg](languages/bg.md) | Bulgarian | 6/6 | yes | 29 | 316 | 499 | 844 |
| [cs](languages/cs.md) | Czech | 6/6 | yes | 27 | 306 | 529 | 862 |
| [de](languages/de.md) | German | 6/6 | yes | 20 | 230 | 419 | 669 |
| [el-GR](languages/el-GR.md) | Greek (Greece) | 6/6 | yes | 33 | 342 | 546 | 921 |
| [en](languages/en.md) | English | 6/6 | yes | 4 | 129 | 383 | 516 |
| [es](languages/es.md) | Spanish | 6/6 | yes | 11 | 145 | 393 | 549 |
| [fi](languages/fi.md) | Finnish | 6/6 | yes | 31 | 395 | 486 | 912 |
| [fr](languages/fr.md) | French | 6/6 | yes | 11 | 295 | 356 | 662 |
| [hy-AM](languages/hy-AM.md) | Armenian (Armenia) | 6/6 | yes | 62 | 463 | 925 | 1450 |
| [it](languages/it.md) | Italian | 6/6 | yes | 17 | 190 | 506 | 713 |
| [ja-JP](languages/ja-JP.md) | Japanese (Japan) | 6/6 | yes | 17 | 205 | 554 | 776 |
| [ko-KR](languages/ko-KR.md) | Korean (South Korea) | 6/6 | yes | 20 | 210 | 537 | 767 |
| [lo-LA](languages/lo-LA.md) | Lao (Laos) | 6/6 | yes | 84 | 590 | 734 | 1408 |
| [lv](languages/lv.md) | Latvian | 6/6 | yes | 84 | 524 | 465 | 1073 |
| [nl](languages/nl.md) | Dutch | 6/6 | yes | 21 | 358 | 590 | 969 |
| [pl](languages/pl.md) | Polish | 6/6 | yes | 11 | 286 | 469 | 766 |
| [pt](languages/pt.md) | Portuguese | 6/6 | yes | 23 | 797 | 592 | 1412 |
| [pt-BR](languages/pt-BR.md) | Brazilian Portuguese | 6/6 | yes | 26 | 215 | 392 | 633 |
| [ro](languages/ro.md) | Romanian | 6/6 | yes | 25 | 509 | 690 | 1224 |
| [ru](languages/ru.md) | Russian | 6/6 | yes | 4 | 182 | 370 | 556 |
| [si](languages/si.md) | Sinhala | 6/6 | yes | 105 | 470 | 840 | 1415 |
| [sk](languages/sk.md) | Slovak | 6/6 | yes | 32 | 307 | 434 | 773 |
| [sl](languages/sl.md) | Slovenian | 6/6 | yes | 52 | 417 | 506 | 975 |
| [sq-AL](languages/sq-AL.md) | Albanian (Albania) | 6/6 | yes | 44 | 385 | 887 | 1316 |
| [sr-Cyrl-RS](languages/sr-Cyrl-RS.md) | Serbian (Cyrillic, Serbia) | 6/6 | yes | 23 | 334 | 895 | 1252 |
| [sr-Latn-RS](languages/sr-Latn-RS.md) | Serbian (Latin, Serbia) | 6/6 | yes | 18 | 255 | 970 | 1243 |
| [tr](languages/tr.md) | Turkish | 6/6 | yes | 26 | 341 | 354 | 721 |
| [uk-UA](languages/uk-UA.md) | Ukrainian (Ukraine) | 6/6 | yes | 13 | 203 | 426 | 642 |
| [vi](languages/vi.md) | Vietnamese | 6/6 | yes | 43 | 212 | 568 | 823 |
| [zh-CN](languages/zh-CN.md) | Chinese (China) | 6/6 | yes | 14 | 191 | 470 | 675 |

- **Critical**: the string misleads the user or breaks: opposite or wrong meaning, a lost variable, the wrong language.
- **Major**: a visible error: grammar, a missing part of the sentence, the wrong term.
- **Minor**: punctuation, inconsistent wording, style.

## Findings by type

| Type | Count |
|---|---|
| inconsistency | 8784 |
| incorrect_translation | 5845 |
| grammar | 5418 |
| terminology | 3436 |
| style | 2295 |
| spelling | 1730 |
| punctuation | 787 |
| wrong_language | 515 |
| missing_content | 449 |
| stale_translation | 312 |
| extra_content | 80 |
| source_error | 67 |
| missing_tag | 19 |
| missing_variable | 1 |

## Keys with findings in 20 or more languages

These usually point at an unclear or recently reworded English string.

| Key | English | Languages |
|---|---|---|
| Common:AIProjectEdit | Edit project | 31: ar-SA, az, bg, cs, de, el-GR, es, fi, fr, hy-AM, it, ja-JP, ko-KR, lo-LA, lv, nl, pl, pt, pt-BR, ro, ru, si, sk, sl, sq-AL, sr-Cyrl-RS, sr-Latn-RS, tr, uk-UA, vi, zh-CN |
| Common:AIProjectModelUnavailableManager | The model of this project is no longer available. Choose another model in the project settings to continue chatting. | 31: ar-SA, az, bg, cs, de, el-GR, es, fi, fr, hy-AM, it, ja-JP, ko-KR, lo-LA, lv, nl, pl, pt, pt-BR, ro, ru, si, sk, sl, sq-AL, sr-Cyrl-RS, sr-Latn-RS, tr, uk-UA, vi, zh-CN |
| Common:AIProjectModelUnavailableMember | The model of this project is no longer available. Ask a Project manager to choose another model. | 31: ar-SA, az, bg, cs, de, el-GR, es, fi, fr, hy-AM, it, ja-JP, ko-KR, lo-LA, lv, nl, pl, pt, pt-BR, ro, ru, si, sk, sl, sq-AL, sr-Cyrl-RS, sr-Latn-RS, tr, uk-UA, vi, zh-CN |
| Common:AIProjectNotAvailable | This AI project is no longer available | 31: ar-SA, az, bg, cs, de, el-GR, es, fi, fr, hy-AM, it, ja-JP, ko-KR, lo-LA, lv, nl, pl, pt, pt-BR, ro, ru, si, sk, sl, sq-AL, sr-Cyrl-RS, sr-Latn-RS, tr, uk-UA, vi, zh-CN |
| Common:AIProjectRoomDescription | A project that binds a model, Instructions rooms and Knowledge rooms for the chats of its members. | 31: ar-SA, az, bg, cs, de, el-GR, es, fi, fr, hy-AM, it, ja-JP, ko-KR, lo-LA, lv, nl, pl, pt, pt-BR, ro, ru, si, sk, sl, sq-AL, sr-Cyrl-RS, sr-Latn-RS, tr, uk-UA, vi, zh-CN |
| Common:BuiltInAIServiceDisabled | Built-in AI service, enabled on the &lt;1>Services&lt;/1> page | 31: ar-SA, az, bg, cs, de, el-GR, es, fi, fr, hy-AM, it, ja-JP, ko-KR, lo-LA, lv, nl, pl, pt, pt-BR, ro, ru, si, sk, sl, sq-AL, sr-Cyrl-RS, sr-Latn-RS, tr, uk-UA, vi, zh-CN |
| Common:ChooseYourCountryDescription | Select a country to browse available form templates | 31: ar-SA, az, bg, cs, de, el-GR, es, fi, fr, hy-AM, it, ja-JP, ko-KR, lo-LA, lv, nl, pl, pt, pt-BR, ro, ru, si, sk, sl, sq-AL, sr-Cyrl-RS, sr-Latn-RS, tr, uk-UA, vi, zh-CN |
| Common:DashboardInstallBulletInvite | Ready for the whole team | 31: ar-SA, az, bg, cs, de, el-GR, es, fi, fr, hy-AM, it, ja-JP, ko-KR, lo-LA, lv, nl, pl, pt, pt-BR, ro, ru, si, sk, sl, sq-AL, sr-Cyrl-RS, sr-Latn-RS, tr, uk-UA, vi, zh-CN |
| Common:DashboardInstallKeepOpen | Please don't close this window until setup is finished — if you cancel, you'll need to start over. | 31: ar-SA, az, bg, cs, de, el-GR, es, fi, fr, hy-AM, it, ja-JP, ko-KR, lo-LA, lv, nl, pl, pt, pt-BR, ro, ru, si, sk, sl, sq-AL, sr-Cyrl-RS, sr-Latn-RS, tr, uk-UA, vi, zh-CN |
| Common:DashboardInstallStepCreateBlankForm | Adding your first form | 31: ar-SA, az, bg, cs, de, el-GR, es, fi, fr, hy-AM, it, ja-JP, ko-KR, lo-LA, lv, nl, pl, pt, pt-BR, ro, ru, si, sk, sl, sq-AL, sr-Cyrl-RS, sr-Latn-RS, tr, uk-UA, vi, zh-CN |
| Common:DashboardInstallStepCreateRoom | Setting things up | 31: ar-SA, az, bg, cs, de, el-GR, es, fi, fr, hy-AM, it, ja-JP, ko-KR, lo-LA, lv, nl, pl, pt, pt-BR, ro, ru, si, sk, sl, sq-AL, sr-Cyrl-RS, sr-Latn-RS, tr, uk-UA, vi, zh-CN |
| Common:DashboardInstallStepInviteEveryone | Inviting your team | 31: ar-SA, az, bg, cs, de, el-GR, es, fi, fr, hy-AM, it, ja-JP, ko-KR, lo-LA, lv, nl, pl, pt, pt-BR, ro, ru, si, sk, sl, sq-AL, sr-Cyrl-RS, sr-Latn-RS, tr, uk-UA, vi, zh-CN |
| Common:RoleAIAgentManagerDescription | Agent managers can manage the assigned AI agent, invite new users, and assign roles below their level.\nThey can use the chat, upload knowledge files, work with | 31: ar-SA, az, bg, cs, de, el-GR, es, fi, fr, hy-AM, it, ja-JP, ko-KR, lo-LA, lv, nl, pl, pt, pt-BR, ro, ru, si, sk, sl, sq-AL, sr-Cyrl-RS, sr-Latn-RS, tr, uk-UA, vi, zh-CN |
| Confirm:SuccessDeactivate | Your account has been successfully deactivated. In 10 seconds you will be redirected to the &lt;1>site&lt;/1>. | 31: ar-SA, az, bg, cs, de, el-GR, es, fi, fr, hy-AM, it, ja-JP, ko-KR, lo-LA, lv, nl, pl, pt, pt-BR, ro, ru, si, sk, sl, sq-AL, sr-Cyrl-RS, sr-Latn-RS, tr, uk-UA, vi, zh-CN |
| Confirm:SuccessReactivate | Your account has been successfully reactivated. In 10 seconds you will be redirected to the &lt;1>workspace&lt;/1>. | 31: ar-SA, az, bg, cs, de, el-GR, es, fi, fr, hy-AM, it, ja-JP, ko-KR, lo-LA, lv, nl, pl, pt, pt-BR, ro, ru, si, sk, sl, sq-AL, sr-Cyrl-RS, sr-Latn-RS, tr, uk-UA, vi, zh-CN |
| Confirm:SuccessRemoved | Your account has been successfully removed. In 10 seconds you will be redirected to the &lt;1>site&lt;/1>. | 31: ar-SA, az, bg, cs, de, el-GR, es, fi, fr, hy-AM, it, ja-JP, ko-KR, lo-LA, lv, nl, pl, pt, pt-BR, ro, ru, si, sk, sl, sq-AL, sr-Cyrl-RS, sr-Latn-RS, tr, uk-UA, vi, zh-CN |
| DocsConnect:CardDescription | Embed {{productName}} — online editing engine for documents, spreadsheets, presentations, forms, and PDFs — into your own infrastructure. Create cloud instances | 31: ar-SA, az, bg, cs, de, el-GR, es, fi, fr, hy-AM, it, ja-JP, ko-KR, lo-LA, lv, nl, pl, pt, pt-BR, ro, ru, si, sk, sl, sq-AL, sr-Cyrl-RS, sr-Latn-RS, tr, uk-UA, vi, zh-CN |
| DocsConnect:TrialAvailable | Free 30-day trial available, with Dev Pack included. No credit card required. | 31: ar-SA, az, bg, cs, de, el-GR, es, fi, fr, hy-AM, it, ja-JP, ko-KR, lo-LA, lv, nl, pl, pt, pt-BR, ro, ru, si, sk, sl, sq-AL, sr-Cyrl-RS, sr-Latn-RS, tr, uk-UA, vi, zh-CN |
| JavascriptSdk:SelectToPortal | Select to the workspace | 31: ar-SA, az, bg, cs, de, el-GR, es, fi, fr, hy-AM, it, ja-JP, ko-KR, lo-LA, lv, nl, pl, pt, pt-BR, ro, ru, si, sk, sl, sq-AL, sr-Cyrl-RS, sr-Latn-RS, tr, uk-UA, vi, zh-CN |
| Common:LibraryTemplateHowToText | Click "Use Template" to add a copy to My Forms. From there you can edit the form fields, set up the filling flow, and share it with recipients. Once filled, the | 30: ar-SA, az, bg, cs, de, el-GR, es, fi, fr, hy-AM, it, ja-JP, ko-KR, lo-LA, lv, nl, pl, pt, ro, ru, si, sk, sl, sq-AL, sr-Cyrl-RS, sr-Latn-RS, tr, uk-UA, vi, zh-CN |
| Confirm:DeleteProfileConfirmationInfo | By clicking "Disable my account" you agree with our &lt;1>Privacy policy.&lt;/1> | 30: ar-SA, az, bg, cs, de, el-GR, es, fi, fr, hy-AM, it, ja-JP, ko-KR, lo-LA, lv, nl, pl, pt, pt-BR, ro, si, sk, sl, sq-AL, sr-Cyrl-RS, sr-Latn-RS, tr, uk-UA, vi, zh-CN |
| DeleteSelfProfileDialog:DeleteOwnerRestrictionText | Being an owner of this workspace, you must transfer the ownership to another user before you can disable your account. Please choose a new owner to proceed. | 30: ar-SA, az, bg, cs, de, el-GR, es, fi, fr, hy-AM, it, ja-JP, ko-KR, lo-LA, lv, nl, pl, pt, pt-BR, ro, si, sk, sl, sq-AL, sr-Cyrl-RS, sr-Latn-RS, tr, uk-UA, vi, zh-CN |
| SingleSignOn:AttributeMatchingTooltip | The correspondence of the Single Sign-On attributes to the entries of the 'Accounts' section. | 30: az, bg, cs, de, el-GR, es, fi, fr, hy-AM, it, ja-JP, ko-KR, lo-LA, lv, nl, pl, pt, pt-BR, ro, ru, si, sk, sl, sq-AL, sr-Cyrl-RS, sr-Latn-RS, tr, uk-UA, vi, zh-CN |
| AiSuggestions:FilesFolderRenameFolderPrompt | Rename folder in the current folder and show the proposed change before applying it. If this information is not provided, ask me for the new name. | 29: ar-SA, az, bg, de, el-GR, es, fi, fr, hy-AM, it, ja-JP, ko-KR, lo-LA, lv, nl, pl, pt, pt-BR, ro, ru, si, sk, sq-AL, sr-Cyrl-RS, sr-Latn-RS, tr, uk-UA, vi, zh-CN |
| Confirm:DeleteProfileConfirmation | Attention! You are about to disable your account. | 29: ar-SA, az, bg, cs, de, el-GR, es, fi, fr, hy-AM, it, ja-JP, ko-KR, lo-LA, lv, nl, pl, pt, pt-BR, ro, si, sk, sl, sr-Cyrl-RS, sr-Latn-RS, tr, uk-UA, vi, zh-CN |
| Confirm:DeleteProfileSuccessMessage | Your account is disabled | 29: ar-SA, az, bg, cs, de, el-GR, es, fi, fr, hy-AM, it, ja-JP, ko-KR, lo-LA, lv, nl, pl, pt, pt-BR, ro, si, sk, sl, sr-Cyrl-RS, sr-Latn-RS, tr, uk-UA, vi, zh-CN |
| DeleteSelfProfileDialog:DeleteProfileInfo | Send the instructions for account disabling to the email address | 29: ar-SA, az, bg, cs, de, el-GR, es, fi, fr, hy-AM, it, ja-JP, ko-KR, lo-LA, lv, nl, pl, pt, pt-BR, ro, si, sk, sl, sr-Cyrl-RS, sr-Latn-RS, tr, uk-UA, vi, zh-CN |
| InfoPanel:FormRoomCollectionConnectedDescriptionRoom | Form responses are automatically saved in the Complete folder as a spreadsheet. | 29: ar-SA, az, bg, cs, de, el-GR, es, fi, fr, hy-AM, ja-JP, ko-KR, lo-LA, lv, nl, pl, pt, pt-BR, ro, si, sk, sl, sq-AL, sr-Cyrl-RS, sr-Latn-RS, tr, uk-UA, vi, zh-CN |
| Ldap:LdapMobileSyncDescription | Specify your company information, add links to external resources, and email addresses displayed within the online office interface. | 29: ar-SA, az, bg, cs, de, el-GR, es, fi, fr, hy-AM, it, ja-JP, ko-KR, lo-LA, lv, nl, pl, pt, pt-BR, ru, si, sk, sl, sq-AL, sr-Cyrl-RS, tr, uk-UA, vi, zh-CN |
| OAuth:DeleteApplicationDescription | If you delete this application, all active consents and authorization will be revoked. If a user tries to open the consent screen for this app, an error will oc | 29: ar-SA, az, bg, cs, de, es, fi, fr, hy-AM, it, ja-JP, ko-KR, lo-LA, lv, nl, pl, pt, pt-BR, ro, ru, si, sl, sq-AL, sr-Cyrl-RS, sr-Latn-RS, tr, uk-UA, vi, zh-CN |
| OAuth:DeleteApplicationsDescription | If you delete this application, all active consents and authorization will be revoked. If a user tries to open the consent screen for this app, an error will oc | 29: ar-SA, az, bg, cs, de, el-GR, es, fi, fr, hy-AM, it, ja-JP, ko-KR, lo-LA, nl, pl, pt, pt-BR, ro, ru, si, sl, sq-AL, sr-Cyrl-RS, sr-Latn-RS, tr, uk-UA, vi, zh-CN |
| OAuth:OAuthAppDescription | Use OAuth 2.0 to authorize access to the {{organizationName}} {{productName}} API and perform actions like accessing files. Register new applications here, and  | 29: ar-SA, az, bg, cs, de, el-GR, es, fi, fr, hy-AM, it, ja-JP, lo-LA, lv, nl, pl, pt, pt-BR, ro, ru, si, sk, sl, sq-AL, sr-Cyrl-RS, sr-Latn-RS, tr, vi, zh-CN |
| Common:InviteViaLinkDescriptionAgentGuest | Create a universal link for self-authorization in the agent as a guest. | 28: ar-SA, az, cs, de, el-GR, es, fi, fr, hy-AM, it, ja-JP, ko-KR, lo-LA, lv, pl, pt, pt-BR, ro, si, sk, sl, sq-AL, sr-Cyrl-RS, sr-Latn-RS, tr, uk-UA, vi, zh-CN |
| Common:InviteViaLinkDescriptionRoomGuest | Create a universal link for self-authorization in the room as a guest. | 28: ar-SA, az, cs, de, el-GR, es, fi, fr, hy-AM, it, ja-JP, ko-KR, lo-LA, lv, nl, pl, pt, pt-BR, ro, si, sk, sl, sq-AL, sr-Cyrl-RS, sr-Latn-RS, tr, vi, zh-CN |
| Common:InviteViaLinkDescriptionRoomMembers | Create a universal link for members for self-authorization in the room. | 28: ar-SA, az, bg, cs, de, el-GR, es, fi, fr, hy-AM, it, ja-JP, ko-KR, lo-LA, lv, nl, pl, pt, pt-BR, ro, sk, sl, sq-AL, sr-Cyrl-RS, sr-Latn-RS, tr, vi, zh-CN |
| Common:TourCompletedFolder | Each completed file is named with a number, the submitter's name, and the submission date. Use the AI Chat button to ask questions or get summaries about submis | 28: az, bg, cs, de, el-GR, es, fi, hy-AM, it, ko-KR, lo-LA, lv, nl, pl, pt, pt-BR, ro, ru, si, sk, sl, sq-AL, sr-Cyrl-RS, sr-Latn-RS, tr, uk-UA, vi, zh-CN |
| Common:InviteViaLinkDescriptionFormSpaceGuest | Create a universal link for self-authorization in the space as a guest. | 27: ar-SA, az, cs, de, el-GR, es, fi, fr, hy-AM, it, ja-JP, ko-KR, lo-LA, lv, pl, pt, pt-BR, ro, si, sk, sl, sq-AL, sr-Cyrl-RS, sr-Latn-RS, tr, vi, zh-CN |
| Common:RoleAIAgentViewerDescription | Viewers can only view files in Result storage with outputs generated by others.\nThey do not have access to the chat or the knowledge base. | 27: ar-SA, az, cs, de, el-GR, es, fi, fr, hy-AM, it, ja-JP, ko-KR, lo-LA, nl, pl, pt, pt-BR, ro, ru, si, sk, sl, sq-AL, sr-Cyrl-RS, sr-Latn-RS, tr, zh-CN |
| Common:RoomLifeTimeSet | Set lifetime of &lt;1>{{data}}&lt;/1> for all files in room | 27: ar-SA, az, bg, cs, de, es, fi, fr, hy-AM, it, ja-JP, ko-KR, lo-LA, lv, nl, pl, pt, pt-BR, ro, si, sk, sq-AL, sr-Cyrl-RS, sr-Latn-RS, tr, uk-UA, vi |
| Ldap:LdapMobileSettingsDescription | Use this option to provide on-brand experience to your users. These settings will be effective for all of your workspaces. | 27: ar-SA, az, bg, cs, de, el-GR, es, fi, fr, hy-AM, it, ja-JP, ko-KR, lv, nl, pl, pt, pt-BR, ro, ru, si, sk, sl, sq-AL, tr, vi, zh-CN |
| ChangeUserTypeDialog:ChangeGuestsTypeToManagerMulti | The selected guests will be moved to the {{membersSection}} section and assigned the &lt;strong>'{{ secondType }}'&lt;/strong> type. Room admins can create and  | 26: ar-SA, az, bg, cs, de, el-GR, es, fi, fr, hy-AM, ko-KR, lo-LA, lv, nl, pl, pt, ro, ru, si, sk, sq-AL, sr-Cyrl-RS, sr-Latn-RS, uk-UA, vi, zh-CN |
| Common:InviteViaLinkDescriptionAgentMembers | Create a universal link for members for self-authorization in the agent. | 26: ar-SA, az, cs, de, el-GR, es, fi, fr, hy-AM, it, ja-JP, ko-KR, lo-LA, lv, pl, pt, pt-BR, ro, sk, sl, sq-AL, sr-Cyrl-RS, sr-Latn-RS, tr, vi, zh-CN |
| Common:YouHaveNotAddedAnyPayment | You have not added any payment | 26: ar-SA, az, bg, cs, de, el-GR, es, fi, fr, hy-AM, it, lo-LA, lv, nl, pl, pt, pt-BR, ro, ru, si, sk, sl, sq-AL, sr-Cyrl-RS, tr, uk-UA |
| Files:ReorderIndex | The Reorder action will remove spaces in the indexes. The files will be re-indexed in order with offset to fill in missing indexes. | 26: ar-SA, bg, cs, es, fi, fr, hy-AM, it, ja-JP, ko-KR, lo-LA, lv, nl, pl, pt, pt-BR, ro, ru, si, sl, sq-AL, sr-Cyrl-RS, sr-Latn-RS, tr, vi, zh-CN |
| MainBar:StorageAndUserHeader | The limit for storage space and the number of admins is about to be exceeded | 26: ar-SA, az, bg, cs, de, el-GR, fi, hy-AM, it, lo-LA, lv, nl, pl, pt, pt-BR, ro, ru, si, sk, sl, sq-AL, sr-Cyrl-RS, sr-Latn-RS, tr, uk-UA, vi |
| Common:TourAccess | Manage who can access this forms room. Add Form Admins and Form Managers to control permissions. | 26: az, bg, cs, de, el-GR, es, fi, fr, hy-AM, it, ja-JP, ko-KR, lo-LA, lv, nl, pt, ro, si, sk, sl, sq-AL, sr-Cyrl-RS, sr-Latn-RS, tr, vi, zh-CN |
| ChangeUserTypeDialog:ChangeGuestsTypeToManager | Guest &lt;strong>{{userName}}&lt;/strong> will be moved to the {{membersSection}} section and assigned the &lt;strong>'{{ secondType }}'&lt;/strong> type. Room  | 25: ar-SA, az, bg, cs, de, el-GR, es, fi, fr, ko-KR, lv, nl, pl, pt, pt-BR, ro, ru, si, sk, sq-AL, sr-Cyrl-RS, sr-Latn-RS, uk-UA, vi, zh-CN |
| Common:AiRoomsTurnedOff | AI has been turned off. AI rooms are unavailable until the Full admin turns it on again. | 25: ar-SA, az, bg, cs, de, el-GR, es, it, ja-JP, ko-KR, lo-LA, lv, nl, pl, pt, pt-BR, ro, ru, sk, sl, sr-Cyrl-RS, sr-Latn-RS, uk-UA, vi, zh-CN |
| Common:AmoutWithStorageUnit | Amount ({{storageUnit}}) | 25: ar-SA, az, bg, cs, de, el-GR, es, fi, fr, hy-AM, it, ja-JP, lv, nl, pl, pt, pt-BR, ro, si, sk, sl, tr, uk-UA, vi, zh-CN |
| Common:RemoveUserFromEncryptedRoomWarning | Remove this user from the encrypted room? Their wrapped key will be removed from every existing file, so they can no longer download new copies. However, anythi | 25: ar-SA, az, bg, cs, el-GR, fi, hy-AM, it, ja-JP, ko-KR, lo-LA, lv, nl, pl, pt, ro, ru, si, sl, sq-AL, sr-Cyrl-RS, sr-Latn-RS, tr, uk-UA, vi |
| Common:RoomTags | &lt;bold>{{roomName}}&lt;/bold> room tags | 25: ar-SA, bg, cs, de, el-GR, es, fi, fr, hy-AM, it, ko-KR, lo-LA, lv, nl, pl, pt, pt-BR, ro, sk, sl, sq-AL, sr-Cyrl-RS, sr-Latn-RS, uk-UA, vi |
| Common:SaveOrChange | Please eliminate the mismatch in the conflicting parameter to proceed or keep your active pricing plan. | 25: ar-SA, az, bg, de, el-GR, es, fi, fr, hy-AM, ko-KR, lo-LA, lv, nl, pl, pt, pt-BR, ro, si, sl, sq-AL, sr-Cyrl-RS, sr-Latn-RS, tr, vi, zh-CN |
| Common:WantLeaveAgent | Do you really want to leave this agent? You will be able to join it again via new invitation by an agent admin. | 25: ar-SA, az, bg, cs, de, el-GR, fi, fr, ja-JP, ko-KR, lo-LA, lv, nl, pl, pt, pt-BR, ro, sk, sl, sq-AL, sr-Cyrl-RS, tr, uk-UA, vi, zh-CN |
| Files:ScheduledTrashMove | {{date}} will be moved to {{sectionName}} | 25: ar-SA, bg, cs, de, el-GR, es, fi, fr, hy-AM, it, ja-JP, ko-KR, lv, nl, pl, pt, pt-BR, ru, sl, sq-AL, sr-Cyrl-RS, sr-Latn-RS, tr, uk-UA, vi |
| InfoPanel:FormRoomGoToCompleteFolder | Go to Complete folder | 25: ar-SA, az, bg, cs, de, el-GR, es, fi, hy-AM, ko-KR, lo-LA, lv, nl, pl, pt-BR, ro, si, sl, sq-AL, sr-Cyrl-RS, sr-Latn-RS, tr, uk-UA, vi, zh-CN |
| JavascriptSdk:SelectButtonText | Select Button text | 25: ar-SA, az, bg, cs, el-GR, es, fi, fr, hy-AM, it, ja-JP, ko-KR, lv, nl, pt, pt-BR, ro, ru, sk, sl, sq-AL, sr-Cyrl-RS, tr, vi, zh-CN |
| OAuth:RevokeConsentDescriptionGroup | Once you revoke the consent to use the {{organizationName}} {{productName}} auth data in the services, {{organizationName}} {{productName}} will automatically s | 25: ar-SA, bg, cs, el-GR, fi, hy-AM, it, ja-JP, lo-LA, lv, nl, pl, pt, pt-BR, ro, ru, si, sk, sl, sq-AL, sr-Cyrl-RS, tr, uk-UA, vi, zh-CN |
| Settings:LicenseLimitDescription | The license limit counter consists of: already existing accounts in the workspace and new users that you want to import. If you import users who already have an | 25: ar-SA, az, bg, de, es, fi, fr, hy-AM, it, ko-KR, lo-LA, nl, pt, ro, ru, si, sk, sl, sq-AL, sr-Cyrl-RS, sr-Latn-RS, tr, uk-UA, vi, zh-CN |
| Common:AddonPerUserLimitLifetime | Lifetime limit per user: {{amount}}. Spending per user is in &lt;1>Contacts&lt;/1>. | 25: az, bg, cs, de, el-GR, es, fi, fr, hy-AM, it, ja-JP, ko-KR, lo-LA, lv, nl, pl, pt, pt-BR, ro, sk, sq-AL, sr-Cyrl-RS, sr-Latn-RS, tr, zh-CN |
| Common:RoomQuotaLimitWarning | Room quota limit is about to be reached. | 25: az, de, el-GR, es, fi, fr, hy-AM, it, ja-JP, ko-KR, lo-LA, lv, nl, pl, pt, pt-BR, ro, ru, si, sl, sr-Cyrl-RS, sr-Latn-RS, tr, uk-UA, zh-CN |
| CreateEditRoomDialog:AutomaticIndexingDescription | Enable automatic indexing to index files and folders by serial number. Sorting by number will be set as default for all users. | 25: az, bg, cs, de, es, fi, fr, hy-AM, it, lo-LA, lv, nl, pl, pt, ro, ru, si, sk, sl, sq-AL, sr-Cyrl-RS, sr-Latn-RS, uk-UA, vi, zh-CN |
| Files:MarkingRead | Marking is read | 25: az, bg, cs, de, el-GR, fi, fr, hy-AM, it, ja-JP, ko-KR, lo-LA, lv, nl, pt, pt-BR, ro, ru, si, sk, sl, sq-AL, uk-UA, vi, zh-CN |
| MainBar:UserQuotaHeader | The number of admins is about to be exceeded: {{currentValue}} / {{maxValue}} | 25: az, bg, cs, de, el-GR, es, hy-AM, it, ko-KR, lo-LA, lv, nl, pl, pt, pt-BR, ro, ru, si, sk, sq-AL, sr-Cyrl-RS, sr-Latn-RS, tr, uk-UA, vi |
| Settings:AiServicesManagementDescription | Turn AI agents & tools on or off across {{productName}} and {{organizationName}} editors. When disabled, the {{aiSettings}} section is hidden, AI agents become  | 25: bg, cs, de, el-GR, es, fr, hy-AM, it, ja-JP, lo-LA, nl, pl, pt, pt-BR, ro, ru, si, sk, sl, sq-AL, sr-Cyrl-RS, sr-Latn-RS, tr, uk-UA, vi |
| Common:BusinessRequestDescription | The pricing plans with more {{peopleNumber}} admins are available upon request only. | 24: ar-SA, az, cs, de, es, fi, fr, hy-AM, it, ja-JP, lo-LA, lv, nl, pt, pt-BR, ro, ru, si, sl, sq-AL, sr-Cyrl-RS, sr-Latn-RS, vi, zh-CN |
| Common:HistorySubmittedPartDescription | Submitted their part. The form was sent to the next recipient. | 24: ar-SA, bg, cs, de, el-GR, fi, fr, hy-AM, ko-KR, lo-LA, lv, nl, pl, pt, pt-BR, ru, sk, sl, sq-AL, sr-Cyrl-RS, sr-Latn-RS, tr, uk-UA, vi |
| Common:RemoveTag | &lt;1>{{tag}}&lt;/1> tag removed. | 24: ar-SA, az, bg, cs, de, el-GR, es, fi, fr, hy-AM, lo-LA, lv, nl, pl, pt, pt-BR, ro, sk, sl, sq-AL, sr-Cyrl-RS, sr-Latn-RS, uk-UA, vi |
| Common:RoleAIAgentContentCreatorDescription | Content creators can use the chat and work with files in Result storage.\nThey can upload files to the knowledge base but can’t manage users or access agent set | 24: ar-SA, az, cs, de, el-GR, es, fi, fr, hy-AM, it, ja-JP, ko-KR, lo-LA, nl, pt, ro, ru, sk, sl, sr-Cyrl-RS, sr-Latn-RS, tr, uk-UA, zh-CN |
| Common:StorageWarning | You will keep your full {{amount}} access until the end of your paid billing period. If your storage exceeds the new limit at the start of the next period, you’ | 24: ar-SA, az, bg, cs, de, el-GR, es, fi, fr, ja-JP, ko-KR, lo-LA, lv, nl, pl, pt, pt-BR, sk, sl, sr-Cyrl-RS, sr-Latn-RS, tr, uk-UA, zh-CN |
| Common:TourBilling | Manage your subscription plan and payment details for this forms room. | 24: ar-SA, az, bg, cs, de, el-GR, es, fi, fr, hy-AM, it, ja-JP, ko-KR, lo-LA, lv, pl, pt, ru, sk, sl, sq-AL, sr-Cyrl-RS, sr-Latn-RS, zh-CN |
| DeleteProfileEverDialog:DeleteReqassignDescriptionGuest | The {{userCaption}} will be deleted from all rooms to which they were invited. Documents created by this {{userCaption}} in rooms will be automatically reassign | 24: ar-SA, bg, cs, de, el-GR, fi, fr, it, ja-JP, ko-KR, lo-LA, lv, nl, pl, pt, ro, ru, si, sl, sq-AL, sr-Cyrl-RS, sr-Latn-RS, uk-UA, vi |
| JavascriptSdk:SdkPackageVersionInfo | For connect as package version always latest | 24: ar-SA, az, bg, cs, de, el-GR, fi, fr, hy-AM, it, ja-JP, lo-LA, lv, nl, pl, pt, pt-BR, ro, si, sk, sl, sq-AL, tr, vi |
| Ldap:LdapAutoSyncToggleDescription | Syncing pulls in all your workspace data and keeps it updated whenever settings change — run it anytime you have new user data to bring in. | 24: ar-SA, bg, de, el-GR, es, fi, fr, hy-AM, it, ko-KR, lv, nl, pl, pt, pt-BR, ru, si, sk, sl, sq-AL, sr-Cyrl-RS, tr, vi, zh-CN |
| OAuth:DisableApplicationsDescription | If you disable these applications, all active consents and authorization will be revoked. If necessary, you can enable the disabled applications later. | 24: ar-SA, az, bg, cs, el-GR, fi, fr, hy-AM, it, lv, nl, pl, pt, pt-BR, ro, ru, si, sk, sl, sq-AL, sr-Cyrl-RS, sr-Latn-RS, tr, uk-UA |
| Settings:ResetTemplateDescription | Are you sure you want to reset the current state of the blank to its default state?\n You will not be able to undo this action. | 24: ar-SA, az, bg, cs, el-GR, es, fi, hy-AM, it, ja-JP, ko-KR, lo-LA, lv, nl, pl, pt, si, sl, sq-AL, sr-Latn-RS, tr, uk-UA, vi, zh-CN |
| Common:AddonLimitLifetime | Lifetime spending limit. | 24: az, bg, cs, de, el-GR, es, fi, fr, it, ja-JP, ko-KR, lo-LA, lv, nl, pl, pt, pt-BR, ro, sk, sq-AL, sr-Cyrl-RS, sr-Latn-RS, tr, zh-CN |
| Settings:DocumentServiceLocationUrlInternal | Document Service address for internal requests from the workspace | 24: az, bg, cs, de, el-GR, es, fi, fr, hy-AM, it, ja-JP, lv, pl, pt, pt-BR, ro, si, sk, sq-AL, sr-Cyrl-RS, sr-Latn-RS, tr, uk-UA, zh-CN |
| Common:LibraryStep1Desc | Browse {{count}} templates available in {{language}} | 23: ar-SA, az, bg, cs, el-GR, es, fi, fr, hy-AM, it, ja-JP, ko-KR, lo-LA, lv, pl, sk, sl, sq-AL, sr-Latn-RS, tr, uk-UA, vi, zh-CN |
| Common:PlanStorageLimit | New tariff's limitation is &lt;1>{{storageValue}}&lt;/1> of storage, and your current used storage is &lt;1>{{currentStorageValue}}&lt;/1>. | 23: ar-SA, az, de, el-GR, es, fi, hy-AM, lo-LA, lv, nl, pt-BR, ro, ru, si, sk, sl, sq-AL, sr-Cyrl-RS, sr-Latn-RS, tr, uk-UA, vi, zh-CN |
| Common:RoomUpdateAccess | has been assigned role | 23: ar-SA, az, bg, cs, de, el-GR, es, fi, fr, it, ja-JP, lv, nl, pl, pt, pt-BR, ro, ru, si, sk, sl, sr-Latn-RS, tr |
| Common:TrialDaysLeft | Trial {{count}} days | 23: ar-SA, az, bg, cs, de, el-GR, es, fr, ja-JP, ko-KR, lv, nl, pl, pt-BR, ro, ru, sk, sq-AL, sr-Cyrl-RS, sr-Latn-RS, tr, vi, zh-CN |
| Common:WantToRestoreTheRoom | All shared links in this room will become active, and its contents will be available to everyone with the link. Do you want to restore the room? | 23: ar-SA, az, bg, cs, el-GR, es, fi, fr, it, ja-JP, lo-LA, lv, nl, pt, pt-BR, ro, ru, si, sr-Cyrl-RS, sr-Latn-RS, tr, vi, zh-CN |
| EmptyView:SharePublicRoomOptionDescription | Enable external link access to other users. | 23: ar-SA, az, bg, cs, de, el-GR, fi, fr, hy-AM, it, ja-JP, lo-LA, lv, nl, pt, pt-BR, si, sk, sl, sq-AL, sr-Cyrl-RS, tr, zh-CN |
| Files:TooltipElementsCopyMessage | Copy {{element}} elements | 23: ar-SA, az, de, el-GR, fi, fr, hy-AM, ja-JP, ko-KR, lo-LA, pl, pt-BR, ro, ru, sk, sl, sq-AL, sr-Cyrl-RS, sr-Latn-RS, tr, uk-UA, vi, zh-CN |
| JavascriptSdk:UploaderDescription | Embed an uploader to allow users to upload files to the selected folder. | 23: ar-SA, bg, cs, el-GR, es, fr, hy-AM, it, ja-JP, ko-KR, lo-LA, lv, nl, pl, pt, pt-BR, ro, sk, sl, sq-AL, sr-Cyrl-RS, sr-Latn-RS, tr |
| Ldap:LdapGroupMembershipTooltip | Enable this option if you want to add groups from LDAP server to the workspace Accounts. Please note that only users who belong to these groups will be added. | 23: ar-SA, bg, de, el-GR, es, hy-AM, it, ja-JP, ko-KR, lo-LA, nl, pt, pt-BR, ro, ru, si, sl, sq-AL, sr-Cyrl-RS, sr-Latn-RS, tr, vi, zh-CN |
| Ldap:LdapUserDNTooltip | Enter the distinguished name to the directory containing users you want to add. | 23: ar-SA, az, bg, de, el-GR, fi, hy-AM, it, ja-JP, lo-LA, lv, pl, pt, ro, si, sk, sl, sq-AL, sr-Cyrl-RS, sr-Latn-RS, uk-UA, vi, zh-CN |
| Settings:SelectUsersDescriptionGoogle | Check users from the list to import into {{organizationName}} {{productName}}. Users from Google Workspace will be imported without First Name / Last Name, and  | 23: ar-SA, az, bg, el-GR, fi, hy-AM, ja-JP, ko-KR, lo-LA, lv, nl, pt, pt-BR, ro, ru, si, sk, sl, sq-AL, sr-Cyrl-RS, sr-Latn-RS, vi, zh-CN |
| Common:BringCreditBackUpTo | Bring credit back up to | 23: az, bg, cs, el-GR, es, fi, hy-AM, ko-KR, lo-LA, lv, nl, pl, pt, ro, si, sk, sq-AL, sr-Cyrl-RS, sr-Latn-RS, tr, uk-UA, vi, zh-CN |
| Common:Domain | Domain | 23: az, bg, cs, de, es, fi, fr, it, ja-JP, ko-KR, lo-LA, lv, nl, pl, pt, pt-BR, ro, ru, si, sl, tr, uk-UA, zh-CN |
| Common:RoomQuotaReached | Room quota limit has been reached. | 23: az, bg, cs, el-GR, fi, fr, hy-AM, it, ja-JP, ko-KR, lo-LA, lv, nl, pl, pt, pt-BR, ro, ru, si, sk, sr-Cyrl-RS, sr-Latn-RS, uk-UA |
| Login:ErrorInvalidText | In 10 seconds you will be redirected to the &lt;1>workspace&lt;/1> | 23: az, cs, de, el-GR, es, fi, fr, it, ko-KR, lv, nl, pl, pt, pt-BR, ru, sk, sl, sq-AL, sr-Cyrl-RS, sr-Latn-RS, tr, uk-UA, vi |
| ChangePortalOwner:DoTheSame | Do the same as administrators | 22: ar-SA, az, bg, cs, de, el-GR, hy-AM, it, ja-JP, lo-LA, lv, nl, pl, pt, pt-BR, ro, ru, sk, sl, sr-Cyrl-RS, sr-Latn-RS, uk-UA |
| Common:EditUserCount | {{count}} workspace users | 22: ar-SA, az, bg, cs, el-GR, hy-AM, ko-KR, lo-LA, nl, pl, pt, pt-BR, ro, ru, si, sk, sl, sr-Cyrl-RS, sr-Latn-RS, uk-UA, vi, zh-CN |
| Common:ForDays | for days: {{count}} | 22: ar-SA, cs, de, es, fr, ja-JP, ko-KR, lo-LA, nl, pl, pt, pt-BR, ru, si, sk, sl, sq-AL, sr-Cyrl-RS, sr-Latn-RS, tr, uk-UA, vi |
| Common:PrivateRoomDisclosureBody | Encryption runs entirely in your browser, so files are readable only by the people you invite. You rely on the code your workspace serves — lock your session wh | 22: ar-SA, bg, cs, el-GR, fi, hy-AM, ja-JP, ko-KR, lo-LA, lv, pl, ro, ru, si, sk, sl, sq-AL, sr-Cyrl-RS, sr-Latn-RS, tr, uk-UA, zh-CN |
| Common:RoleRoomAdminFormRoomDescription | Room admins can create and manage rooms, invite new users and assign roles of room admin or lower. Room admins can upload forms to the space and have full acces | 22: ar-SA, az, cs, de, es, fi, fr, hy-AM, ja-JP, ko-KR, lo-LA, lv, nl, pl, pt, pt-BR, ro, si, sr-Cyrl-RS, sr-Latn-RS, uk-UA, zh-CN |
| ConvertPasswordDialog:ConversionPasswordMasterFormCaption | Enter a password to save as PDF form | 22: ar-SA, az, de, el-GR, fi, hy-AM, ja-JP, ko-KR, lo-LA, lv, nl, pl, pt, pt-BR, si, sk, sl, sq-AL, sr-Cyrl-RS, sr-Latn-RS, tr, vi |
| EmptyView:EmptyTemplatesDescription | You can create a template from a room in the Room section | 22: ar-SA, az, bg, cs, el-GR, fi, fr, it, ko-KR, lo-LA, nl, pl, pt, pt-BR, ro, ru, si, sk, sl, tr, uk-UA, zh-CN |
| Files:TooltipElementsMoveMessage | Move {{element}} elements | 22: ar-SA, az, el-GR, fi, fr, hy-AM, ja-JP, ko-KR, lo-LA, nl, pl, ro, ru, sk, sl, sq-AL, sr-Cyrl-RS, sr-Latn-RS, tr, uk-UA, vi, zh-CN |
| JavascriptSdk:TabPlugins | Tab Plugins | 22: ar-SA, az, bg, cs, el-GR, es, fi, hy-AM, ko-KR, lv, pt, pt-BR, ro, si, sk, sl, sq-AL, sr-Cyrl-RS, sr-Latn-RS, tr, uk-UA, zh-CN |
| SMTPSettings:HostLogin | Host login | 22: ar-SA, az, bg, el-GR, es, fi, fr, hy-AM, ja-JP, lo-LA, lv, nl, pl, ro, si, sk, sl, sr-Cyrl-RS, sr-Latn-RS, tr, vi, zh-CN |
| Webhooks:WebhooksGuide | Read the Webhooks guide to learn more. | 22: ar-SA, az, bg, cs, de, el-GR, fr, hy-AM, ja-JP, ko-KR, lo-LA, lv, nl, pt, pt-BR, ro, si, sl, sq-AL, sr-Latn-RS, tr, vi |
| Webhooks:WebhooksInfo | Use webhooks to trigger custom actions in other apps or websites whenever specific events happen in {{organizationName}} {{productName}}.\nCreate and manage you | 22: ar-SA, az, bg, cs, de, el-GR, es, fr, hy-AM, it, ja-JP, ko-KR, lo-LA, nl, pl, pt, pt-BR, ro, si, sr-Cyrl-RS, sr-Latn-RS, tr |
| Common:KeyChangedLastSeen | Last seen: {{date}} | 22: az, bg, cs, el-GR, es, fi, fr, hy-AM, it, lv, pl, pt, pt-BR, ro, sk, sl, sq-AL, sr-Cyrl-RS, sr-Latn-RS, tr, uk-UA, vi |
| Common:WantToRestoreTheRooms | All shared links in restored rooms will become active, and their contents will be available to everyone with the room links. Do you want to restore the rooms? | 22: az, bg, cs, el-GR, es, fi, fr, it, lo-LA, lv, nl, pt, pt-BR, ro, ru, si, sq-AL, sr-Cyrl-RS, sr-Latn-RS, tr, vi, zh-CN |
| Files:FilesMovedToTrashNotice | After files will be moved to {{sectionName}}. | 22: az, bg, cs, de, el-GR, fi, hy-AM, ja-JP, ko-KR, lo-LA, lv, nl, pl, pt, si, sk, sl, sr-Cyrl-RS, sr-Latn-RS, tr, uk-UA, vi |
| OAuth:AuthorizeLink | Authorize link | 22: az, bg, es, fi, fr, hy-AM, it, lo-LA, lv, nl, pl, pt, ro, ru, si, sk, sl, sq-AL, sr-Cyrl-RS, sr-Latn-RS, uk-UA, vi |
| AiSuggestions:RoomsTemplatesUpdateTemplatePrompt | Update template across available room templates and show the proposed change before applying it. If this information is not provided, ask me for the template na | 21: ar-SA, bg, de, el-GR, es, fr, hy-AM, it, ja-JP, nl, pl, pt, pt-BR, ro, ru, si, sq-AL, sr-Cyrl-RS, uk-UA, vi, zh-CN |
| ChangeUserStatusDialog:DisableGeneralDescription | You can later delete or enable the disabled users if needed. Note that you can’t disable users such as the owner and yourself. | 21: ar-SA, az, bg, cs, de, el-GR, es, hy-AM, ja-JP, lo-LA, lv, pl, pt, pt-BR, ro, si, sk, sq-AL, sr-Cyrl-RS, sr-Latn-RS, uk-UA |
| Common:BackupsNotAvailable | Backups unavailable — top up wallet | 21: ar-SA, az, bg, cs, el-GR, es, fi, fr, hy-AM, lo-LA, lv, nl, pl, pt-BR, ro, sk, sl, sq-AL, sr-Cyrl-RS, tr, uk-UA |
| Common:LinkExpirationDate | The file shared by link will expire in &lt;1>{{date}}&lt;/1> | 21: ar-SA, az, bg, de, el-GR, es, fr, hy-AM, it, lv, nl, pt, pt-BR, ro, si, sq-AL, sr-Cyrl-RS, sr-Latn-RS, tr, uk-UA, vi |
| Common:SharePermissionsEntityAccessScope | &lt;1>{{accessType}}&lt;/1> will be able to &lt;3>{{accessRights}}&lt;/3> {{shareContents}} of {{shareParent}}. | 21: ar-SA, az, cs, el-GR, fi, fr, hy-AM, it, ko-KR, nl, pl, pt, pt-BR, ro, ru, si, sl, sq-AL, sr-Cyrl-RS, sr-Latn-RS, tr |
| Common:TopUpAndUpgrade | Top up & Upgrade | 21: ar-SA, az, cs, el-GR, es, fi, hy-AM, it, ko-KR, lo-LA, lv, pl, pt, pt-BR, ro, ru, si, sk, sq-AL, sr-Cyrl-RS, uk-UA |
| DeleteProfileEverDialog:DeleteReassignDescriptionUser | {{warningMessageMyDocuments}} All shared files as well as rooms created by this contact will be reassigned automatically to an admin performing the deletion: &l | 21: ar-SA, az, bg, cs, de, el-GR, es, fi, fr, hy-AM, lo-LA, lv, nl, pl, pt, pt-BR, ro, sl, sq-AL, sr-Cyrl-RS, sr-Latn-RS |
| Files:WillBeDeletedPermanently | {{date}} will be deleted permanently | 21: ar-SA, bg, de, el-GR, es, fr, hy-AM, it, ja-JP, ko-KR, lo-LA, nl, pt, pt-BR, ro, sl, sq-AL, sr-Cyrl-RS, sr-Latn-RS, tr, vi |
| InfoPanel:AndMoreLabel | and &lt;1>{{count}} more&lt;/1> | 21: ar-SA, az, cs, de, el-GR, fi, fr, hy-AM, it, ja-JP, ko-KR, lo-LA, lv, nl, pt, ro, sl, sq-AL, sr-Cyrl-RS, sr-Latn-RS, vi |
| JavascriptSdk:LinkSetDescription3 | A {{parameter1}}, {{parameter2}}, and {{parameter3}} is set for this link. To configure it, | 21: ar-SA, az, cs, el-GR, es, fi, fr, hy-AM, it, ja-JP, ko-KR, lo-LA, lv, nl, pl, pt, pt-BR, ro, sq-AL, sr-Cyrl-RS, sr-Latn-RS |
| Ldap:LdapGroupDNTooltip | Enter the distinguished name to the directory containing groups you want to add. | 21: ar-SA, az, bg, de, el-GR, fi, hy-AM, it, ko-KR, lo-LA, lv, pl, ro, ru, si, sk, sl, sq-AL, sr-Cyrl-RS, sr-Latn-RS, vi |
| Ldap:LdapSecondName | Second name | 21: ar-SA, bg, cs, el-GR, es, fi, it, ko-KR, lo-LA, nl, pt, pt-BR, ro, si, sk, sl, sq-AL, sr-Cyrl-RS, sr-Latn-RS, tr, uk-UA |
| Settings:SelectUsersDescriptionNextcloud | Check users from the list to import into {{organizationName}} {{productName}}. Only users with emails can be selected. Users already existing in {{organizationN | 21: ar-SA, az, bg, el-GR, fi, hy-AM, ja-JP, ko-KR, lo-LA, lv, pt, pt-BR, ru, si, sk, sl, sq-AL, sr-Cyrl-RS, sr-Latn-RS, uk-UA, vi |
| Settings:SelectUsersDescriptionWorkspace | Check users from the list to import into {{organizationName}} {{productName}}. Users already existing in {{organizationName}} {{productName}} are highlighted wi | 21: ar-SA, az, bg, el-GR, fi, hy-AM, ja-JP, ko-KR, lo-LA, lv, pt, ro, ru, si, sk, sl, sq-AL, sr-Cyrl-RS, sr-Latn-RS, tr, vi |
| Settings:TrustedMailMobileDescription | Trusted Mail Domain Settings is a way to specify the mail servers used for user self-registration. | 21: ar-SA, az, bg, cs, de, fi, fr, hy-AM, it, ja-JP, lo-LA, nl, pl, pt, pt-BR, si, sq-AL, sr-Latn-RS, tr, vi, zh-CN |
| WebPlugins:PluginSDKDescription | Use the Plugin SDK to add new functionality, connect third-party services, or improve the existing experience. Browse sample plugins below, with source code ava | 21: ar-SA, az, es, fi, fr, hy-AM, it, ja-JP, ko-KR, lo-LA, lv, pt, pt-BR, ro, ru, sl, sq-AL, sr-Cyrl-RS, sr-Latn-RS, tr, zh-CN |
| Common:DueToday | Due today | 21: az, bg, cs, el-GR, fi, fr, hy-AM, ko-KR, lo-LA, nl, pl, pt, pt-BR, ro, ru, sk, sl, tr, uk-UA, vi, zh-CN |
| Webhooks:DeliveryTime | Delivery time | 21: az, bg, cs, de, es, fr, hy-AM, it, ko-KR, pl, pt, pt-BR, ro, si, sk, sr-Cyrl-RS, sr-Latn-RS, tr, uk-UA, vi, zh-CN |
| Common:AskAnyQuestion | Ask any question or describe what you need | 21: bg, de, el-GR, es, fi, it, ja-JP, ko-KR, lv, nl, pt, ro, ru, si, sk, sl, sq-AL, sr-Cyrl-RS, sr-Latn-RS, uk-UA, vi |
| AiSuggestions:FormsTemplatesSaveAsTemplatePrompt | Save as a template across available form templates in a clear, reusable structure. If this information is not provided, ask me for the template name, intended u | 20: ar-SA, bg, de, el-GR, es, fr, hy-AM, it, nl, pl, pt, pt-BR, ro, ru, si, sq-AL, sr-Cyrl-RS, uk-UA, vi, zh-CN |
| AiSuggestions:RoomsTemplatesSaveAsTemplatePrompt | Save as a template across available room templates in a clear, reusable structure. If this information is not provided, ask me for the template name, intended u | 20: ar-SA, bg, de, el-GR, es, fr, hy-AM, it, nl, pl, pt, pt-BR, ro, ru, si, sq-AL, sr-Cyrl-RS, uk-UA, vi, zh-CN |
| Common:ArbiterPreviewIntro_other | I'll create {{count}} expert agents and 1 arbiter for the domain | 20: ar-SA, az, bg, cs, fi, hy-AM, ko-KR, lo-LA, lv, nl, pl, ru, si, sk, sl, sr-Cyrl-RS, sr-Latn-RS, uk-UA, vi, zh-CN |
| Common:DeleteItemsForever | These {{itemCount}} items will be permanently deleted. Are you sure? | 20: ar-SA, bg, cs, hy-AM, it, lo-LA, lv, nl, pl, pt, ru, si, sk, sl, sq-AL, sr-Cyrl-RS, sr-Latn-RS, uk-UA, vi, zh-CN |
| Common:EncryptionUploadWrapFailed | Encryption sealing failed for the uploaded file. It may not be openable; please remove it and re-upload. | 20: ar-SA, bg, cs, de, fr, hy-AM, it, ja-JP, lo-LA, pl, ro, ru, si, sk, sl, sq-AL, sr-Latn-RS, tr, vi, zh-CN |
| Common:FileWillBeDeletedPermanently | The file will be deleted permanently {{date}} | 20: ar-SA, az, bg, de, el-GR, es, fr, it, ko-KR, lo-LA, lv, nl, pt, pt-BR, si, sq-AL, sr-Cyrl-RS, sr-Latn-RS, vi, zh-CN |
| Common:PartialPaymentWithDate | Today, you're only paying for the selected amount of {{storageUnit}} for the remaining days until your billing date ({{startDate}} to {{endDate}}). | 20: ar-SA, az, bg, el-GR, fr, hy-AM, ko-KR, lo-LA, lv, pl, pt, pt-BR, ro, ru, sk, sq-AL, tr, uk-UA, vi, zh-CN |
| Common:RoleFormFillerFormRoomDescription | Form fillers can fill out forms and view only their completed/started forms within the Complete and In Process folders. | 20: ar-SA, az, bg, cs, de, fi, hy-AM, ja-JP, lo-LA, nl, pl, pt, pt-BR, ro, si, sk, sq-AL, sr-Cyrl-RS, sr-Latn-RS, zh-CN |
| Files:SyncWithDatabasePending | {{count}} tables will be created after the first form submission | 20: ar-SA, bg, cs, fi, fr, hy-AM, ja-JP, lo-LA, lv, nl, pl, pt, ru, si, sk, sl, sq-AL, sr-Cyrl-RS, sr-Latn-RS, uk-UA |
| Ldap:LdapLoginTooltip | Please specify Login user who has LDAP server read access rights. | 20: ar-SA, az, cs, el-GR, hy-AM, it, ko-KR, lo-LA, nl, pl, pt, pt-BR, ro, si, sl, sr-Cyrl-RS, sr-Latn-RS, tr, vi, zh-CN |
| Login:RememberHelper | The default session lifetime is 20 minutes. Check this option to set it to 1 year. To set your own value, go to Settings. | 20: ar-SA, az, bg, de, el-GR, es, hy-AM, it, ja-JP, ko-KR, lo-LA, nl, pt-BR, ro, ru, si, sl, sq-AL, uk-UA, zh-CN |
| MainBar:RoomQuotaHeader | The number of rooms is about to be exceeded: {{currentValue}} / {{maxValue}} | 20: ar-SA, az, bg, de, es, fi, fr, hy-AM, ja-JP, ko-KR, lo-LA, lv, nl, pt, pt-BR, ru, sl, sr-Cyrl-RS, tr, vi |
| MainBar:UserTariffAlmostReachedForAdmins | Once the limit is reached, all users will be added with User permissions only. To be able to add further admins, &lt;1>click here&lt;/1> to upgrade your tariff  | 20: ar-SA, az, bg, cs, de, el-GR, es, fi, hy-AM, lo-LA, nl, pl, si, sk, sl, sq-AL, sr-Cyrl-RS, sr-Latn-RS, vi, zh-CN |
| Management:EncryptDataWarningDescription | Storage encryption may take time. The workspaces will be unavailable during the process. Make sure that you have enough storage and that your data is backed up. | 20: ar-SA, cs, de, el-GR, fi, fr, hy-AM, ja-JP, ko-KR, lo-LA, lv, pt, ro, ru, si, sq-AL, sr-Cyrl-RS, sr-Latn-RS, vi, zh-CN |
| SingleSignOn:SPAssertionConsumerURLTooltip | The Service provider URL address where it receives and processes assertions from the Identity provider | 20: ar-SA, az, bg, cs, de, es, fi, ja-JP, ko-KR, lo-LA, lv, nl, ro, ru, si, sk, sr-Cyrl-RS, sr-Latn-RS, tr, uk-UA |
| SingleSignOn:SPSingleLogoutURL | Service provider single logout URL (support POST and Redirect binding): | 20: ar-SA, az, bg, cs, de, el-GR, es, fi, hy-AM, it, lv, nl, pt-BR, ro, sk, sl, sq-AL, sr-Cyrl-RS, sr-Latn-RS, uk-UA |
| login/Errors:SsoSettingsDisabled | Single sign-on is disabled | 20: ar-SA, bg, cs, es, hy-AM, it, ko-KR, lo-LA, lv, nl, pl, pt, pt-BR, si, sk, sl, sq-AL, tr, uk-UA, vi |
| Common:ChangeShedule | Change scheduled | 20: az, bg, cs, el-GR, fi, fr, ja-JP, ko-KR, lo-LA, lv, nl, pl, pt, ro, si, sk, sl, tr, uk-UA, vi |
| Common:DowngradeScheduled | Change scheduled: Storage adjustment, {{fromSize}} → {{toSize}} | 20: az, bg, cs, el-GR, fi, hy-AM, ja-JP, lo-LA, lv, nl, pl, pt-BR, ro, sk, sl, sq-AL, sr-Cyrl-RS, uk-UA, vi, zh-CN |
| Common:GracePeriodActive | The grace period is active &lt;1>from {{fromDate}} to {{byDate}}&lt;/1> (days remaining: {{delayDaysCount}}). | 20: az, bg, cs, de, fi, hy-AM, ja-JP, lo-LA, lv, nl, pl, pt, si, sk, sl, sq-AL, sr-Cyrl-RS, sr-Latn-RS, tr, uk-UA |
| Common:TourInProgress | Each folder corresponds to a specific form and contains draft files from people who started filling but haven't submitted yet. | 20: az, bg, cs, el-GR, es, ja-JP, lo-LA, lv, nl, pl, pt, pt-BR, ro, ru, si, sk, sl, sr-Cyrl-RS, sr-Latn-RS, vi |
| OAuth:RedirectsURLS | Redirects URLs | 20: az, bg, cs, es, fi, fr, hy-AM, it, ja-JP, ko-KR, lo-LA, lv, nl, pl, pt, pt-BR, ru, si, sq-AL, vi |
| Settings:DeveloperToolsAccessDescription | Choose whether all users (except guests) can see the Developer Tools section, or restrict it to just the owner and full admins by selecting Disabled. | 20: az, bg, de, el-GR, es, fi, hy-AM, ja-JP, lo-LA, lv, nl, pt-BR, si, sk, sl, sq-AL, sr-Cyrl-RS, sr-Latn-RS, tr, vi |
| Settings:LicenseLimitCounter | License limit Admins: | 20: az, bg, cs, de, el-GR, fi, fr, hy-AM, it, ko-KR, lo-LA, lv, pl, pt, pt-BR, ro, si, sr-Cyrl-RS, tr, vi |

## Continuing an interrupted run

Nothing is left to review. Progress is stored per unit in [state](state), so finished units are never repeated.

```bash
node .claude/scripts/i18n/translation-audit.mjs status    # what is left
node .claude/scripts/i18n/translation-audit.mjs prepare   # add units for new keys
node .claude/scripts/i18n/translation-audit.mjs meta      # rewrite confirmed findings into .meta
node .claude/scripts/i18n/translation-audit.mjs report    # rebuild these pages
```

A string edited after its review counts as pending again, and its old finding is dropped from the pages and, after `meta`, from `.meta`.
Each confirmed finding is also stored in the key's `.meta` file under `languages.<lang>.ai_spell_check_issues` with `checked_by: "translation-audit"`, where the translation app shows it.
