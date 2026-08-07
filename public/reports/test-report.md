# Test Report

**Generated**: 2026-03-20 20:31:09 UTC

| Metric | Value |
|--------|-------|
| Tests | 390 |
| Assertions | 1310 |
| Failures | 1 |
| Errors | 0 |
| Time | 14.13s |

## Test Suites

### Unit (210 tests)

#### ✅ AdminMiddlewareTest

| Test | Time | Result |
|------|------|--------|
| Admin user passes through | 351ms | ✅ |
| Non admin user gets 403 | 22ms | ✅ |
| Unauthenticated user gets 403 | 17ms | ✅ |
| Non admin abort has 403 status | 21ms | ✅ |

#### ✅ AppServiceProviderTest

| Test | Time | Result |
|------|------|--------|
| Chia service is registered as singleton | 25ms | ✅ |
| Queue processing event sets cache | 28ms | ✅ |
| Queue processed event logs metric | 24ms | ✅ |
| Queue failed event logs metric with exception | 20ms | ✅ |

#### ✅ ApplyFarmerSessionLifetimeTest

| Test | Time | Result |
|------|------|--------|
| Authenticated farmer with custom lifetime overrides config | 32ms | ✅ |
| Authenticated farmer without custom lifetime keeps default | 21ms | ✅ |
| Unauthenticated request keeps default config | 18ms | ✅ |
| Middleware passes request through | 22ms | ✅ |
| Each preset value is applied correctly | 33ms | ✅ |

#### ✅ BlockModelTest

| Test | Time | Result |
|------|------|--------|
| Block can be created with factory | 27ms | ✅ |
| Block has correct fillable attributes | 20ms | ✅ |
| Confirmed is cast to boolean | 23ms | ✅ |
| Unconfirmed state | 23ms | ✅ |
| Block stores correct values | 21ms | ✅ |
| Block mass assignment | 19ms | ✅ |

#### ✅ BlsServiceTest

| Test | Time | Result |
|------|------|--------|
| Verify returns true on successful verification | 39ms | ✅ |
| Verify returns false on invalid signature | 18ms | ✅ |
| Verify returns false on script error | 18ms | ✅ |
| Verify returns false on exception | 17ms | ✅ |
| Verify strips 0x prefix | 17ms | ✅ |
| Verify handles no prefix | 18ms | ✅ |
| Verify login returns true on success | 18ms | ✅ |
| Verify login returns false on invalid signature | 17ms | ✅ |
| Verify login returns false on script error | 17ms | ✅ |
| Verify login returns false on exception | 18ms | ✅ |
| Verify login strips 0x prefix | 17ms | ✅ |
| Validate token accepts current token | 17ms | ✅ |
| Validate token accepts plus one skew | 17ms | ✅ |
| Validate token accepts minus one skew | 17ms | ✅ |
| Validate token rejects out of range | 17ms | ✅ |

#### ✅ ChiaServiceTest

| Test | Time | Result |
|------|------|--------|
| Get blockchain state returns data | 45ms | ✅ |
| Get blockchain state returns null on error | 18ms | ✅ |
| Get blockchain state returns null on exception | 18ms | ✅ |
| Get peak height returns height | 18ms | ✅ |
| Get peak height returns null on failure | 18ms | ✅ |
| Get coin records by puzzle hash | 18ms | ✅ |
| Get coin records by puzzle hash with start height | 17ms | ✅ |
| Get coin records by puzzle hash returns null on error | 18ms | ✅ |
| Push tx success | 18ms | ✅ |
| Push tx failure | 18ms | ✅ |
| Request handles connection exception | 18ms | ✅ |
| Request enforces tls 1 3 | 18ms | ✅ |

#### ✅ Events\BroadcastEventsTest

| Test | Time | Result |
|------|------|--------|
| Pool stats updated broadcasts on public pool channel | 29ms | ✅ |
| New block found broadcasts on public pool channel | 19ms | ✅ |
| Leaderboard updated broadcasts on public pool channel | 20ms | ✅ |
| Partial received broadcasts on private farmer channel | 22ms | ✅ |
| Farmer stats updated broadcasts on private farmer channel | 20ms | ✅ |
| Payout processed broadcasts on private farmer channel | 19ms | ✅ |
| Admin metrics updated broadcasts on private admin channel | 19ms | ✅ |

#### ✅ Events\PoolStatsUpdatedTest

| Test | Time | Result |
|------|------|--------|
| Pool updated event has correct data | 27ms | ✅ |

#### ✅ ExampleTest

| Test | Time | Result |
|------|------|--------|
| That true is true | 2ms | ✅ |

#### ✅ FarmerModelTest

| Test | Time | Result |
|------|------|--------|
| Farmer has name accessor | 23ms | ✅ |
| Farmer uses string primary key | 22ms | ✅ |
| Farmer casts booleans | 23ms | ✅ |
| Farmer has partials relationship | 29ms | ✅ |
| Farmer has payouts relationship | 26ms | ✅ |
| Farmer fillable attributes | 21ms | ✅ |
| Profile picture url returns uploaded image | 33ms | ✅ |
| Profile picture url returns nft when no upload | 21ms | ✅ |
| Profile picture url returns identicon fallback | 20ms | ✅ |

#### ✅ HandleInertiaRequestsTest

| Test | Time | Result |
|------|------|--------|
| Shares authenticated user data | 31ms | ✅ |
| Shares null when guest | 17ms | ✅ |

#### ✅ MockTestJobTest

| Test | Time | Result |
|------|------|--------|
| Mock job can be instantiated and handled | 1133ms | ✅ |
| Test job can be instantiated and handled | 20ms | ✅ |

#### ✅ PartialModelTest

| Test | Time | Result |
|------|------|--------|
| Partial belongs to farmer | 28ms | ✅ |
| Partial fillable attributes | 23ms | ✅ |
| Partial status defaults to ok | 22ms | ✅ |
| Partial points defaults to zero | 25ms | ✅ |

#### ✅ PayoutBatchTest

| Test | Time | Result |
|------|------|--------|
| Can create payout batch | 33ms | ✅ |
| Status checkers return correct values | 23ms | ✅ |
| Mark submitted updates status and transaction id | 20ms | ✅ |
| Mark confirmed updates batch and payouts | 27ms | ✅ |
| Mark failed updates batch and payouts | 25ms | ✅ |
| Total xch accessor | 18ms | ✅ |
| Pool fee xch accessor | 18ms | ✅ |
| Has many payouts relationship | 27ms | ✅ |

#### ✅ PayoutModelTest

| Test | Time | Result |
|------|------|--------|
| Payout amount xch accessor | 24ms | ✅ |
| Payout amount xch accessor small amount | 18ms | ✅ |
| Payout belongs to farmer | 23ms | ✅ |
| Payout belongs to batch | 26ms | ✅ |
| Payout casts | 22ms | ✅ |

#### ✅ PayoutServiceTest

| Test | Time | Result |
|------|------|--------|
| Create batch returns null below minimum threshold | 24ms | ✅ |
| Create batch returns null when no farmers have points | 23ms | ✅ |
| Create batch returns null when total points is zero | 22ms | ✅ |
| Create batch returns null for non pool members | 22ms | ✅ |
| Create batch distributes proportionally by points | 28ms | ✅ |
| Create batch does not clear farmer points | 25ms | ✅ |
| Create batch skips farmers below minimum | 28ms | ✅ |
| Create batch returns null when mojo per point is zero | 23ms | ✅ |
| Create batch returns null when all below minimum | 28ms | ✅ |
| Submit batch fails if not pending | 22ms | ✅ |
| Submit batch marks failed if no payouts | 23ms | ✅ |
| Submit batch includes pool fee in additions | 28ms | ✅ |
| Submit batch success updates status | 30ms | ✅ |
| Submit batch marks failed on rpc error | 27ms | ✅ |
| Submit batch marks failed on exception | 26ms | ✅ |
| Submit batch clears farmer points on success | 26ms | ✅ |
| Submit batch preserves points on rpc error | 25ms | ✅ |
| Submit batch preserves points on exception | 25ms | ✅ |
| Check confirmation returns false if not submitted | 18ms | ✅ |
| Check confirmation returns true when confirmed | 21ms | ✅ |
| Check confirmation returns false when not yet confirmed | 19ms | ✅ |
| Check confirmation handles exception | 19ms | ✅ |
| Retry failed batch resubmits successfully | 27ms | ✅ |
| Retry failed batch rejects non failed batch | 19ms | ✅ |
| Retry failed batch rejects max attempts | 19ms | ✅ |
| Submit batch chunks when over max additions | 34ms | ✅ |
| Submit batch does not chunk within limit | 26ms | ✅ |
| Submit batch chunks marks failed on error in first chunk | 33ms | ✅ |
| Submit batch chunks marks failed on exception in second chunk | 33ms | ✅ |
| Create batch initializes attempts to zero | 24ms | ✅ |

#### ✅ PoolSettingModelTest

| Test | Time | Result |
|------|------|--------|
| Pool setting can be created with factory | 47ms | ✅ |
| Pool setting has correct fillable attributes | 18ms | ✅ |
| Typed value returns integer | 18ms | ✅ |
| Typed value returns decimal | 18ms | ✅ |
| Typed value returns boolean true | 18ms | ✅ |
| Typed value returns boolean false | 19ms | ✅ |
| Typed value returns json | 19ms | ✅ |
| Typed value returns string by default | 18ms | ✅ |
| Typed value returns string for unknown type | 18ms | ✅ |
| Pool setting mass assignment | 19ms | ✅ |

#### ✅ PoolSettingServiceTest

| Test | Time | Result |
|------|------|--------|
| Get returns default when no setting exists | 37ms | ✅ |
| Get returns db value over config | 19ms | ✅ |
| Get falls back to config when no db value | 18ms | ✅ |
| Set creates new setting | 19ms | ✅ |
| Set updates existing setting | 20ms | ✅ |
| Get all returns typed values | 20ms | ✅ |
| Get by group filters settings | 19ms | ✅ |
| Bulk update creates multiple settings | 21ms | ✅ |
| Cache is cleared after set | 20ms | ✅ |
| Get pool fee returns default config value | 20ms | ✅ |
| Get payout time returns default | 20ms | ✅ |
| Get wallet type returns default | 21ms | ✅ |
| Json type setting | 24ms | ✅ |
| Get payout timezone returns default | 20ms | ✅ |
| Get payout timezone returns stored value | 21ms | ✅ |
| Bulk update infers decimal and json types | 23ms | ✅ |

#### ✅ ProcessPayoutBatchTest

| Test | Time | Result |
|------|------|--------|
| Job is queued on payouts queue | 40ms | ✅ |
| Job has correct retry configuration | 19ms | ✅ |
| Job unique id for fresh run | 19ms | ✅ |
| Job unique id for retry | 20ms | ✅ |
| Job can be dispatched | 27ms | ✅ |
| Retry job can be dispatched with batch id | 19ms | ✅ |
| Handle creates and submits batch | 21ms | ✅ |
| Handle skips when no balance | 20ms | ✅ |
| Handle skips when no eligible farmers | 20ms | ✅ |
| Handle retry calls retry failed batch | 21ms | ✅ |
| Handle retry skips non failed batch | 22ms | ✅ |
| Handle create fails on null balance | 20ms | ✅ |
| Handle create fails on submission error | 24ms | ✅ |
| Handle retry aborts if batch not found | 21ms | ✅ |
| Handle retry fails on retry error | 24ms | ✅ |
| Job failed method logs error | 20ms | ✅ |

#### ✅ ProfileUpdateRequestTest

| Test | Time | Result |
|------|------|--------|
| Email must be valid email | 41ms | ✅ |
| Valid email passes validation | 34ms | ✅ |
| Invalid email fails validation | 25ms | ✅ |
| Email over 255 chars fails | 24ms | ✅ |
| Same farmer email passes unique check | 23ms | ✅ |

#### ✅ SecurityHeadersTest

| Test | Time | Result |
|------|------|--------|
| Adds strict transport security header | 25ms | ✅ |
| Adds x frame options header | 18ms | ✅ |
| Adds x content type options header | 18ms | ✅ |
| Adds referrer policy header | 20ms | ✅ |
| Adds permissions policy header | 19ms | ✅ |
| All five headers present | 19ms | ✅ |
| Preserves original response content | 20ms | ✅ |
| Works with post request | 18ms | ✅ |

#### ✅ UserModelTest

| Test | Time | Result |
|------|------|--------|
| User can be created with factory | 30ms | ✅ |
| User has correct fillable attributes | 20ms | ✅ |
| User hides sensitive attributes | 20ms | ✅ |
| Password is not visible in array | 22ms | ✅ |
| Email verified at is cast to datetime | 20ms | ✅ |
| Unverified user has null email verified at | 19ms | ✅ |
| Password is hashed | 23ms | ✅ |
| User mass assignment | 20ms | ✅ |

#### ✅ WalletServiceTest

| Test | Time | Result |
|------|------|--------|
| Get wallet balance success | 25ms | ✅ |
| Get wallet balance returns null on failure | 20ms | ✅ |
| Get wallet balance returns null on http error | 23ms | ✅ |
| Send transaction multi success | 19ms | ✅ |
| Send transaction multi failure | 21ms | ✅ |
| Get transaction success | 19ms | ✅ |
| Get transaction returns null on failure | 18ms | ✅ |
| Test connection success | 18ms | ✅ |
| Test connection failure | 19ms | ✅ |
| Test connection exception | 18ms | ✅ |
| Resolve host sage | 40ms | ✅ |
| Resolve host k8s | 18ms | ✅ |
| Resolve host chia cloud | 18ms | ✅ |
| Request exception handling | 18ms | ✅ |
| Send transaction multi with zero fee | 18ms | ✅ |
| Send transaction multi null response | 18ms | ✅ |
| Chia cloud wallet type | 18ms | ✅ |
| Get transaction http error | 18ms | ✅ |
| Request enforces tls 1 3 | 18ms | ✅ |
| Send transaction multi falls back to transaction id key | 18ms | ✅ |
| Get wallet balance returns null when wallet balance key missing | 17ms | ✅ |
| Request with cert and key files | 18ms | ✅ |
| Send transaction multi unknown error when no error key | 18ms | ✅ |
| Test connection returns error array on null balance | 18ms | ✅ |
| Test connection returns error array on exception | 17ms | ✅ |

### Feature (180 tests)

#### ❌ AdminPanelTest

| Test | Time | Result |
|------|------|--------|
| Admin dashboard requires authentication | 121ms | ✅ |
| Admin dashboard denies non admin farmers | 34ms | ✅ |
| Admin dashboard accessible by admin | 151ms | ✅ |
| Admin settings denies non admin | 25ms | ✅ |
| Admin wallet denies non admin | 25ms | ✅ |
| Admin queue denies non admin | 25ms | ✅ |
| Admin cost report denies non admin | 25ms | ✅ |
| Admin queue page loads | 51ms | ✅ |
| Admin cost report page loads | 46ms | ❌ |
| Admin queue retry calls artisan and redirects | 27ms | ✅ |
| Admin queue forget calls artisan and redirects | 26ms | ✅ |
| Admin dashboard returns metrics | 57ms | ✅ |
| Admin dashboard shows recent batches | 60ms | ✅ |
| Admin settings page loads | 41ms | ✅ |
| Admin can update pool settings | 34ms | ✅ |
| Settings validation rejects invalid fee | 27ms | ✅ |
| Settings validation rejects invalid time format | 26ms | ✅ |
| Admin wallet config page loads | 46ms | ✅ |
| Admin can update wallet config | 35ms | ✅ |
| Wallet config validates type | 26ms | ✅ |
| Wallet config validates port range | 25ms | ✅ |
| Farmer is admin defaults to false | 20ms | ✅ |
| Farmer is admin can be set to true | 20ms | ✅ |
| Wallet connection api endpoint | 26ms | ✅ |
| Dashboard metrics with data | 53ms | ✅ |
| Dashboard system health chia exception | 53ms | ✅ |
| Payout batch detail with more than ten payouts | 86ms | ✅ |
| Queue page shows redis jobs | 38ms | ✅ |
| Queue page handles redis exception | 38ms | ✅ |
| Delete pending job success | 24ms | ✅ |
| Delete pending job not found | 24ms | ✅ |
| Delete pending job exception | 25ms | ✅ |
| Admin cost report handles exception reading json | 37ms | ✅ |
| Process pending queue success | 28ms | ✅ |
| Process pending queue nonzero exit | 24ms | ✅ |
| Process pending queue exception | 25ms | ✅ |

#### ✅ AdminPayoutsTest

| Test | Time | Result |
|------|------|--------|
| Payouts page requires admin | 52ms | ✅ |
| Payouts page renders for admin | 39ms | ✅ |
| Payouts page includes stats and batches | 50ms | ✅ |
| Payouts page filters by status | 44ms | ✅ |
| Payout batch detail renders | 44ms | ✅ |
| Payout batch detail includes farmer payouts | 55ms | ✅ |
| Payout batch detail 404 for invalid id | 27ms | ✅ |
| Payout export returns csv | 31ms | ✅ |
| Payout export filters by status | 33ms | ✅ |

#### ✅ Auth\AdminLoginTest

| Test | Time | Result |
|------|------|--------|
| Admin login screen can be rendered | 41ms | ✅ |
| Admins can authenticate using the login screen | 33ms | ✅ |
| Standard farmers cannot authenticate via admin login | 28ms | ✅ |
| Users can not authenticate with invalid password | 233ms | ✅ |

#### ✅ BroadcastPoolStatsCommandTest

| Test | Time | Result |
|------|------|--------|
| Broadcasts pool stats with farmers | 143ms | ✅ |
| Broadcasts pool stats with no blocks | 25ms | ✅ |
| Broadcasts pool stats with no farmers | 22ms | ✅ |
| Leaderboard ranks top farmers | 27ms | ✅ |

#### ✅ Broadcasting\ChannelAuthorizationTest

| Test | Time | Result |
|------|------|--------|
| Farmer channel authorizes matching launcher id | 24ms | ✅ |
| Farmer channel rejects mismatched launcher id | 21ms | ✅ |
| Admin channel authorizes admin farmers | 20ms | ✅ |
| Admin channel rejects non admin farmers | 20ms | ✅ |
| Post partial dispatches partial received and pool stats events | 128ms | ✅ |
| Post farmer dispatches pool stats updated event | 125ms | ✅ |
| Broadcast pool stats command dispatches events | 132ms | ✅ |
| Broadcast admin metrics command dispatches event | 38ms | ✅ |

#### ✅ CheckPayoutStatusCommandTest

| Test | Time | Result |
|------|------|--------|
| No pending batches | 33ms | ✅ |
| Checks submitted batches confirmed | 26ms | ✅ |
| Checks submitted batches still pending | 23ms | ✅ |
| Auto fails stale batches | 26ms | ✅ |
| Stale batch no retry when max attempts exceeded | 26ms | ✅ |

#### ✅ CollectRewardsCommandTest

| Test | Time | Result |
|------|------|--------|
| Fails when peak height unavailable | 25ms | ✅ |
| Fails when target puzzle hash not configured | 21ms | ✅ |
| Fails when coin records unavailable | 21ms | ✅ |
| No unclaimed rewards | 21ms | ✅ |
| Finds unclaimed rewards | 21ms | ✅ |
| Dry run no transactions | 21ms | ✅ |
| Skips unconfirmed coins | 21ms | ✅ |

#### ✅ CreatePayoutsCommandTest

| Test | Time | Result |
|------|------|--------|
| Fails when wallet unavailable | 26ms | ✅ |
| Skips when no balance | 21ms | ✅ |
| Skips when no eligible farmers | 21ms | ✅ |
| Dry run creates but does not submit | 35ms | ✅ |
| Submits batch successfully | 25ms | ✅ |
| Handles submit failure | 25ms | ✅ |
| Dispatches job to queue by default | 21ms | ✅ |
| Dry run fails when wallet unavailable | 21ms | ✅ |
| Dry run skips when no balance | 21ms | ✅ |
| Dry run skips when no batch created | 21ms | ✅ |

#### ✅ ExampleTest

| Test | Time | Result |
|------|------|--------|
| The application returns a successful response | 46ms | ✅ |

#### ✅ FarmerProfileTest

| Test | Time | Result |
|------|------|--------|
| Farmer profile page loads | 150ms | ✅ |
| Farmer profile with partials data | 151ms | ✅ |
| Farmer profile with blocks data | 155ms | ✅ |
| Farmer profile not found returns 404 | 23ms | ✅ |
| Farmer profile non pool member returns 404 | 25ms | ✅ |
| Farmer profile harvester data | 164ms | ✅ |
| Farmer profile empty data | 152ms | ✅ |
| Farmer profile stats structure | 146ms | ✅ |

#### ✅ GenerateLoginLinkCommandTest

| Test | Time | Result |
|------|------|--------|
| Fails when farmer not found | 29ms | ✅ |
| Generates login link with default farmer | 24ms | ✅ |
| Fails on python script error | 24ms | ✅ |
| Fails on unparseable output | 27ms | ✅ |
| Uses custom port | 26ms | ✅ |

#### ✅ LeaderboardTest

| Test | Time | Result |
|------|------|--------|
| Leaderboard requires authentication | 26ms | ✅ |
| Leaderboard loads for authenticated farmer | 35ms | ✅ |
| Leaderboard paginates at 25 per page | 109ms | ✅ |
| Leaderboard orders by points descending | 41ms | ✅ |

#### ✅ PoolApiTest

| Test | Time | Result |
|------|------|--------|
| Pool info returns config | 23ms | ✅ |
| Get farmer returns info | 24ms | ✅ |
| Get farmer unknown returns error | 21ms | ✅ |
| Get farmer validation fails | 21ms | ✅ |
| Get farmer without hex prefix | 23ms | ✅ |
| Post farmer creates farmer | 37ms | ✅ |
| Post farmer missing payload returns error | 20ms | ✅ |
| Post farmer missing signature returns error | 19ms | ✅ |
| Post farmer with no blocks returns na time | 24ms | ✅ |
| Post partial records and increments points | 146ms | ✅ |
| Post partial records with no blocks returns na time | 29ms | ✅ |
| Post partial unknown farmer returns error | 20ms | ✅ |
| Post partial missing payload returns error | 22ms | ✅ |
| Put farmer updates all fields | 28ms | ✅ |
| Put farmer partial update | 26ms | ✅ |
| Put farmer unknown returns error | 22ms | ✅ |
| Put farmer missing payload returns error | 22ms | ✅ |

#### ✅ PoolControllerTest

| Test | Time | Result |
|------|------|--------|
| Welcome page loads | 49ms | ✅ |
| Login unknown farmer redirects | 24ms | ✅ |
| Login expired token redirects | 26ms | ✅ |
| Login invalid signature redirects | 27ms | ✅ |
| Login valid signature redirects to dashboard | 27ms | ✅ |
| Login ensures hex prefix | 27ms | ✅ |
| Login applies custom session lifetime | 27ms | ✅ |
| Dashboard requires authentication | 24ms | ✅ |
| Dashboard loads for authenticated farmer | 171ms | ✅ |
| Dashboard loads with no data | 160ms | ✅ |
| Welcome handles chia service exception | 34ms | ✅ |
| Welcome loads with block displays human time | 157ms | ✅ |
| Welcome loads with missing blocks displays na time | 35ms | ✅ |
| Docs loads for guest | 32ms | ✅ |
| Docs loads for authenticated user | 35ms | ✅ |
| Testing page requires admin | 25ms | ✅ |
| Testing page loads for admin | 71ms | ✅ |
| Testing page tab param | 64ms | ✅ |

#### ✅ PoolLoginTest

| Test | Time | Result |
|------|------|--------|
| Farmer can login with valid signature | 39ms | ✅ |
| Farmer can login via login route | 26ms | ✅ |
| Login route redirects to docs without chia params | 21ms | ✅ |
| Farmer cannot login with invalid signature | 26ms | ✅ |
| Farmer cannot login with expired token | 26ms | ✅ |
| Unknown farmer cannot login | 23ms | ✅ |

#### ✅ ProfileTest

| Test | Time | Result |
|------|------|--------|
| Profile page is displayed | 44ms | ✅ |
| Profile information can be updated | 30ms | ✅ |
| Pool settings can be updated | 29ms | ✅ |
| User can delete their account | 25ms | ✅ |
| Profile picture can be uploaded | 34ms | ✅ |
| Nft pfp can be set | 27ms | ✅ |
| Payout csv can be downloaded | 29ms | ✅ |
| Payout csv returns empty for no payouts | 25ms | ✅ |
| Payout csv returns nothing if fopen fails | 33ms | ✅ |
| Profile page with payout history | 37ms | ✅ |
| Mysql date expression | 269ms | ✅ |
| Mysql date expression fallback | 237ms | ✅ |
| Profile picture upload replaces old | 34ms | ✅ |
| Nft pfp clears uploaded picture | 32ms | ✅ |
| Upload clears nft pfp | 27ms | ✅ |
| Profile picture validation rejects non image | 29ms | ✅ |
| Profile picture validation rejects large file | 26ms | ✅ |
| Delete account cleans up profile picture | 30ms | ✅ |
| Theme can be updated | 29ms | ✅ |
| Theme update rejects invalid theme | 26ms | ✅ |
| Payout csv contains correct data | 32ms | ✅ |
| Profile update resets email verification | 29ms | ✅ |

#### ✅ SessionLifetimeTest

| Test | Time | Result |
|------|------|--------|
| Session lifetime can be updated | 49ms | ✅ |
| Session lifetime accepts all valid presets | 53ms | ✅ |
| Session lifetime rejects invalid values | 49ms | ✅ |
| Session lifetime requires value | 26ms | ✅ |
| Session lifetime applied immediately to current session | 29ms | ✅ |
| Session lifetime requires authentication | 23ms | ✅ |
| Profile page includes session lifetime prop | 39ms | ✅ |
| Profile page returns default when no custom lifetime | 37ms | ✅ |
| Middleware applies farmer session lifetime on web requests | 35ms | ✅ |

#### ✅ ThemeFeatureTest

| Test | Time | Result |
|------|------|--------|
| Farmer can update theme to plasma | 33ms | ✅ |
| Farmer can switch to void theme | 25ms | ✅ |
| Invalid theme is rejected | 24ms | ✅ |
| Legacy theme names are rejected | 25ms | ✅ |
| Theme update requires authentication | 20ms | ✅ |
| Theme persists across requests | 25ms | ✅ |
| Default theme is matrix | 24ms | ✅ |

