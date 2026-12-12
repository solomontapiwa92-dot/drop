# Drop — Firestore Security Specification (Phase 0)

## 1. Data Invariants
1. **Identity Integrity**: A creator profile, drop, or poll can only be created when `creatorId` (or `uid`) matches `request.auth.uid` (or by a verified bootstrapped admin during initial showcase seeding), and `request.auth.token.email_verified == true`.
2. **Platform Binding**: A `Drop` cannot be created unless the parent `creators/{creatorId}` document exists and the drop's `platformId` is included in `creators/{creatorId}.platformIds`.
3. **Unique Username Reservation**: `usernames/{username}` enforces `^[a-z0-9_]{3,30}$` and cannot be overwritten by another user.
4. **Atomic Fan Interactions**:
   - `dropHypes/{dropId}_{userId}` and `drops/{dropId}.hypeCount` must change atomically in the same batch (`hypeCount` +/- 1).
   - `dropNotifications/{dropId}_{userId}` and `drops/{dropId}.notifyCount` must change atomically in the same batch (`notifyCount` +/- 1).
   - `pollVotes/{pollId}_{userId}` and `polls/{pollId}` (`voteCounts[optionId]` + 1, `totalVotes` + 1) must change atomically only when `polls/{pollId}.status == 'open'`.
5. **Terminal State Locking**: Once a `Poll` reaches `status == 'closed'`, neither votes nor edits can reopen or alter vote counts.
6. **PII Isolation**: No email addresses or private search histories live in public `creators`, `drops`, or `polls`. Private user search history (`userPreferences/{uid}`) and fan interactions (`dropHypes`, `dropNotifications`, `pollVotes`) are strictly owner-only readable.
7. **Temporal Integrity**: All `createdAt` and `updatedAt` timestamps must match `request.time`, and `createdAt` is immutable after creation.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Shadow Field Injection on Creator**: `{ uid, username, ..., isVerified: true }` -> Rejected by `keys().hasOnly(...)`.
2. **Identity Spoofing on Drop Create**: `{ creatorId: "other_uid", ... }` -> Rejected by `incoming().creatorId == request.auth.uid`.
3. **Unregistered Platform on Drop Create**: `{ platformId: "twitch" }` when creator only registered `["youtube"]` -> Rejected by `incoming().platformId in creator.platformIds`.
4. **Orphaned Drop Create**: Drop created without an existing `creators/{creatorId}` document -> Rejected by `exists(...)`.
5. **Unverified Email Spoof**: Request with matching admin email where `email_verified: false` -> Rejected by `email_verified == true`.
6. **ID Poisoning**: Document ID longer than 128 chars or containing `/` / `$` -> Rejected by `isValidId()`.
7. **Hype Inflation Without Hype Doc**: Direct `update` to `drops/{dropId}` incrementing `hypeCount` by +50 without `dropHypes` batch write -> Rejected by `hypeCount == existing().hypeCount + 1` and `existsAfter(...)`.
8. **Double Hype / Double Vote**: Second `create` on `dropHypes/{dropId}_{uid}` or `pollVotes/{pollId}_{uid}` -> Rejected by existing document check.
9. **Closed Poll Vote**: Voting on a poll whose `status == 'closed'` -> Rejected by `existing().status == 'open'`.
10. **Vote Tampering Across Options**: `pollVotes` sets `optionId: "opt_0"` while batch increments `voteCounts.opt_1` -> Rejected by `voteCounts.diff(...).affectedKeys().hasOnly([getAfter(voteDoc).data.optionId])`.
11. **PII / Private Preference Scraping**: Non-owner attempting `get` or `list` on `userPreferences/{otherUid}` or `dropNotifications` -> Rejected by `userId == request.auth.uid`.
12. **Client Timestamp Forgery**: Setting `createdAt` to a backdated year 2020 timestamp -> Rejected by `incoming().createdAt == request.time`.
