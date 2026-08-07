# Frontend Test Report

**Generated**: 2026-03-20 20:31:12 UTC
**Framework**: Vitest + React Testing Library

| Metric | Value |
|--------|-------|
| Tests | 219 |
| Passed | 219 |
| Failed | 0 |
| Time | 4.2s |

## Coverage

| Metric | Coverage |
|--------|----------|
| Lines | 100% |
| Functions | 100% |
| Branches | 100% |
| Statements | 100% |

## Test Suites

### ✅ ApplicationLogo.test.jsx (5 tests)

| Test | Time | Result |
|------|------|--------|
| ApplicationLogo > renders an SVG element | 11ms | ✅ |
| ApplicationLogo > has correct viewBox | 1ms | ✅ |
| ApplicationLogo > passes through className prop | 1ms | ✅ |
| ApplicationLogo > passes through additional props | 1ms | ✅ |
| ApplicationLogo > contains a path element | 1ms | ✅ |

### ✅ Checkbox.test.jsx (4 tests)

| Test | Time | Result |
|------|------|--------|
| Checkbox > renders an input checkbox | 163ms | ✅ |
| Checkbox > is unchecked by default | 29ms | ✅ |
| Checkbox > can be toggled | 34ms | ✅ |
| Checkbox > applies custom className | 12ms | ✅ |

### ✅ DangerButton.test.jsx (8 tests)

| Test | Time | Result |
|------|------|--------|
| DangerButton > renders children text | 13ms | ✅ |
| DangerButton > renders as a button element | 126ms | ✅ |
| DangerButton > applies red background classes | 14ms | ✅ |
| DangerButton > applies opacity-25 when disabled | 11ms | ✅ |
| DangerButton > does not apply opacity-25 when not disabled | 19ms | ✅ |
| DangerButton > merges custom className | 10ms | ✅ |
| DangerButton > handles click events | 43ms | ✅ |
| DangerButton > passes through additional props | 4ms | ✅ |

### ✅ Dropdown.test.jsx (10 tests)

| Test | Time | Result |
|------|------|--------|
| Dropdown > renders trigger children | 33ms | ✅ |
| Dropdown > renders trigger as a button | 108ms | ✅ |
| Dropdown > toggles dropdown open on trigger click | 26ms | ✅ |
| Dropdown > renders Dropdown.Link as an anchor | 16ms | ✅ |
| Dropdown > applies custom className to Dropdown.Link | 10ms | ✅ |
| Dropdown > Dropdown.Content uses default width class w-48 | 5ms | ✅ |
| Dropdown > Dropdown.Content uses empty width class when width is not 48 | 4ms | ✅ |
| Dropdown > closes dropdown when clicking the background overlay | 15ms | ✅ |
| Dropdown > closes dropdown when clicking the content wrapper | 9ms | ✅ |
| Dropdown > does not error if trigger parent is not found | 3ms | ✅ |

### ✅ Footer.test.jsx (8 tests)

| Test | Time | Result |
|------|------|--------|
| Footer > renders without crashing | 15ms | ✅ |
| Footer > contains the VAST.FARM branding | 9ms | ✅ |
| Footer > renders with matrix theme | 3ms | ✅ |
| Footer > renders with plasma theme | 36ms | ✅ |
| Footer > renders with void theme | 12ms | ✅ |
| Footer > renders anonymous links for guest users | 177ms | ✅ |
| Footer > renders farmer links for authenticated farmers | 73ms | ✅ |
| Footer > renders admin links for admin users | 81ms | ✅ |

### ✅ InputError.test.jsx (8 tests)

| Test | Time | Result |
|------|------|--------|
| InputError > renders message when provided | 14ms | ✅ |
| InputError > renders as a paragraph element | 6ms | ✅ |
| InputError > returns null when message is empty | 1ms | ✅ |
| InputError > returns null when message is undefined | 1ms | ✅ |
| InputError > returns null when message is null | 1ms | ✅ |
| InputError > applies error text class | 1ms | ✅ |
| InputError > merges custom className | 1ms | ✅ |
| InputError > passes through additional props | 1ms | ✅ |

### ✅ InputLabel.test.jsx (7 tests)

| Test | Time | Result |
|------|------|--------|
| InputLabel > renders value prop as text | 13ms | ✅ |
| InputLabel > renders as a label element | 1ms | ✅ |
| InputLabel > falls back to children when value is not provided | 1ms | ✅ |
| InputLabel > prefers value over children | 1ms | ✅ |
| InputLabel > applies default styling classes | 1ms | ✅ |
| InputLabel > merges custom className | 1ms | ✅ |
| InputLabel > passes through additional props | 1ms | ✅ |

### ✅ Modal.test.jsx (12 tests)

| Test | Time | Result |
|------|------|--------|
| Modal > does not render children when show=false | 32ms | ✅ |
| Modal > renders children when show=true | 25ms | ✅ |
| Modal > renders the dialog element when show=true | 158ms | ✅ |
| Modal > has closeable behavior wired | 39ms | ✅ |
| Modal > renders with default maxWidth | 7ms | ✅ |
| Modal > renders with sm maxWidth | 6ms | ✅ |
| Modal > renders with lg maxWidth | 60ms | ✅ |
| Modal > renders with xl maxWidth | 21ms | ✅ |
| Modal > does not crash when closeable=false | 5ms | ✅ |
| Modal > calls onClose when closeable is true and Escape is pressed | 42ms | ✅ |
| Modal > does not call onClose when closeable is false and Escape is pressed | 35ms | ✅ |
| Modal > uses default onClose if not provided | 49ms | ✅ |

### ✅ NavLink.test.jsx (7 tests)

| Test | Time | Result |
|------|------|--------|
| NavLink > renders children text | 15ms | ✅ |
| NavLink > renders as an anchor element | 2ms | ✅ |
| NavLink > applies active styling when active=true | 1ms | ✅ |
| NavLink > applies inactive styling when active=false | 1ms | ✅ |
| NavLink > defaults to active=false | 1ms | ✅ |
| NavLink > includes transition classes | 1ms | ✅ |
| NavLink > merges custom className | 1ms | ✅ |

### ✅ PixelAvatar.test.jsx (10 tests)

| Test | Time | Result |
|------|------|--------|
| PixelAvatar > renders an SVG element | 14ms | ✅ |
| PixelAvatar > respects the size prop | 2ms | ✅ |
| PixelAvatar > uses default size of 40 | 2ms | ✅ |
| PixelAvatar > has an accessible aria-label | 158ms | ✅ |
| PixelAvatar > renders deterministically for the same farmerId | 9ms | ✅ |
| PixelAvatar > renders different avatars for different farmerIds | 5ms | ✅ |
| PixelAvatar > handles missing farmerId gracefully | 3ms | ✅ |
| PixelAvatar > applies custom className | 9ms | ✅ |
| PixelAvatar > renders colored pixel rects inside the SVG | 6ms | ✅ |
| PixelAvatar > generates all 8 unique characters across different inputs | 149ms | ✅ |

### ✅ PrimaryButton.test.jsx (8 tests)

| Test | Time | Result |
|------|------|--------|
| PrimaryButton > renders children text | 31ms | ✅ |
| PrimaryButton > renders as a button element | 135ms | ✅ |
| PrimaryButton > applies gray background classes | 26ms | ✅ |
| PrimaryButton > applies opacity-25 when disabled | 11ms | ✅ |
| PrimaryButton > does not apply opacity-25 when not disabled | 15ms | ✅ |
| PrimaryButton > merges custom className | 10ms | ✅ |
| PrimaryButton > handles click events | 15ms | ✅ |
| PrimaryButton > passes through additional props | 5ms | ✅ |

### ✅ ProfilePictureForm.test.jsx (2 tests)

| Test | Time | Result |
|------|------|--------|
| ProfilePictureForm > renders the upload tab by default | 27ms | ✅ |
| ProfilePictureForm > displays the filename correctly and prevents overflow when a file is selected | 4ms | ✅ |

### ✅ ResponsiveNavLink.test.jsx (8 tests)

| Test | Time | Result |
|------|------|--------|
| ResponsiveNavLink > renders children text | 15ms | ✅ |
| ResponsiveNavLink > renders as an anchor element | 1ms | ✅ |
| ResponsiveNavLink > applies active styling when active=true | 1ms | ✅ |
| ResponsiveNavLink > applies inactive styling when active=false | 1ms | ✅ |
| ResponsiveNavLink > defaults to active=false | 1ms | ✅ |
| ResponsiveNavLink > has border-l-4 for left border indicator | 1ms | ✅ |
| ResponsiveNavLink > merges custom className | 1ms | ✅ |
| ResponsiveNavLink > passes through additional props | 1ms | ✅ |

### ✅ SecondaryButton.test.jsx (9 tests)

| Test | Time | Result |
|------|------|--------|
| SecondaryButton > renders children text | 19ms | ✅ |
| SecondaryButton > renders as a button element | 128ms | ✅ |
| SecondaryButton > defaults to type="button" | 14ms | ✅ |
| SecondaryButton > accepts custom type | 50ms | ✅ |
| SecondaryButton > applies white background classes | 13ms | ✅ |
| SecondaryButton > applies opacity-25 when disabled | 10ms | ✅ |
| SecondaryButton > does not apply opacity-25 when not disabled | 14ms | ✅ |
| SecondaryButton > merges custom className | 15ms | ✅ |
| SecondaryButton > handles click events | 43ms | ✅ |

### ✅ StatCard.test.jsx (7 tests)

| Test | Time | Result |
|------|------|--------|
| StatCard > renders label and value | 18ms | ✅ |
| StatCard > renders sub text when provided | 1ms | ✅ |
| StatCard > does not render sub text when not provided | 4ms | ✅ |
| StatCard > renders with icon when provided | 2ms | ✅ |
| StatCard > renders with matrix theme styling | 1ms | ✅ |
| StatCard > renders with plasma theme styling | 1ms | ✅ |
| StatCard > renders with void theme styling | 1ms | ✅ |

### ✅ TextInput.test.jsx (10 tests)

| Test | Time | Result |
|------|------|--------|
| TextInput > renders an input element | 34ms | ✅ |
| TextInput > defaults to type="text" | 1ms | ✅ |
| TextInput > accepts custom type | 1ms | ✅ |
| TextInput > applies theme-aware classes | 1ms | ✅ |
| TextInput > merges custom className | 1ms | ✅ |
| TextInput > auto-focuses when isFocused is true | 2ms | ✅ |
| TextInput > does not auto-focus when isFocused is false | 1ms | ✅ |
| TextInput > exposes focus via imperative handle ref | 1ms | ✅ |
| TextInput > handles onChange events | 2ms | ✅ |
| TextInput > passes through additional props | 1ms | ✅ |

### ✅ ThemeContext.test.jsx (21 tests)

| Test | Time | Result |
|------|------|--------|
| ThemeContext > defaults to matrix theme | 14ms | ✅ |
| ThemeContext > respects initialTheme prop | 1ms | ✅ |
| ThemeContext > provides correct chart color for matrix | 1ms | ✅ |
| ThemeContext > provides correct chart color for plasma | 1ms | ✅ |
| ThemeContext > provides correct chart color for void | 1ms | ✅ |
| ThemeContext > switches theme on setTheme call | 174ms | ✅ |
| ThemeContext > persists theme to localStorage | 37ms | ✅ |
| ThemeContext > restores theme from localStorage | 1ms | ✅ |
| ThemeContext > falls back to matrix if stored theme is invalid | 1ms | ✅ |
| ThemeContext > ignores invalid theme names | 44ms | ✅ |
| ThemeContext > calls fetch to persist theme to server | 45ms | ✅ |
| ThemeContext > catches and ignores network errors when persisting theme | 34ms | ✅ |
| themes object > has exactly 3 themes | 0ms | ✅ |
| themes object > has matrix, plasma, and void themes | 0ms | ✅ |
| themes object > matrix theme has all required keys | 0ms | ✅ |
| themes object > plasma theme has all required keys | 0ms | ✅ |
| themes object > void theme has all required keys | 0ms | ✅ |
| themes object > matrix theme colors has primary and background | 0ms | ✅ |
| themes object > plasma theme colors has primary and background | 0ms | ✅ |
| themes object > void theme colors has primary and background | 0ms | ✅ |
| useTheme > throws when used outside ThemeProvider | 23ms | ✅ |

### ✅ AuthenticatedLayout.test.jsx (16 tests)

| Test | Time | Result |
|------|------|--------|
| AuthenticatedLayout > renders children content | 29ms | ✅ |
| AuthenticatedLayout > displays user name in navigation | 12ms | ✅ |
| AuthenticatedLayout > displays user email in mobile nav | 9ms | ✅ |
| AuthenticatedLayout > displays VAST.FARM branding | 9ms | ✅ |
| AuthenticatedLayout > shows navigation links | 23ms | ✅ |
| AuthenticatedLayout > shows theme switcher with all 3 theme options | 11ms | ✅ |
| AuthenticatedLayout > renders header slot when provided | 7ms | ✅ |
| AuthenticatedLayout > does not render header element when header prop is null | 8ms | ✅ |
| AuthenticatedLayout > hides admin link for non-admin users | 29ms | ✅ |
| AuthenticatedLayout > shows admin link for admin users | 8ms | ✅ |
| AuthenticatedLayout > has min-h-screen on root | 5ms | ✅ |
| AuthenticatedLayout > renders with nav, main, and footer structure | 5ms | ✅ |
| AuthenticatedLayout > handles theme switching via buttons | 51ms | ✅ |
| AuthenticatedLayout > toggles mobile navigation upon hamburger button click | 29ms | ✅ |
| AuthenticatedLayout > renders guest login links when user is null | 5ms | ✅ |
| AuthenticatedLayout > renders desktop user dropdown and links | 220ms | ✅ |

### ✅ GuestLayout.test.jsx (9 tests)

| Test | Time | Result |
|------|------|--------|
| GuestLayout > renders children content | 46ms | ✅ |
| GuestLayout > displays VAST branding | 10ms | ✅ |
| GuestLayout > displays the terminal header label | 11ms | ✅ |
| GuestLayout > includes the Footer component | 30ms | ✅ |
| GuestLayout > renders with matrix theme | 4ms | ✅ |
| GuestLayout > renders with plasma theme | 19ms | ✅ |
| GuestLayout > renders with void theme | 5ms | ✅ |
| GuestLayout > has font-mono class on root | 4ms | ✅ |
| GuestLayout > has min-h-screen on root | 4ms | ✅ |

### ✅ useAdminMetrics.test.jsx (2 tests)

| Test | Time | Result |
|------|------|--------|
| useAdminMetrics > returns initial metrics | 7ms | ✅ |
| useAdminMetrics > updates metrics when channel event is received | 1ms | ✅ |

### ✅ useChannel.test.jsx (10 tests)

| Test | Time | Result |
|------|------|--------|
| useChannel > does not throw when echo is null | 8ms | ✅ |
| useChannel > does not throw when channelName is empty | 1ms | ✅ |
| useChannel > does not throw when channelName is null | 1ms | ✅ |
| useChannel > does not throw when eventName is empty | 1ms | ✅ |
| useChannel > does not throw when eventName is null | 1ms | ✅ |
| useChannel > accepts private option without error | 0ms | ✅ |
| useChannel > callback ref is updated on rerender | 1ms | ✅ |
| useChannel > subscribes to public channel and leaves on unmount | 2ms | ✅ |
| useChannel > subscribes to private channel and leaves on unmount | 1ms | ✅ |
| useChannel > calls the provided callback when the channel receives an event | 1ms | ✅ |

### ✅ useFarmerChannel.test.jsx (12 tests)

| Test | Time | Result |
|------|------|--------|
| useFarmerChannel > returns default initial state | 7ms | ✅ |
| useFarmerChannel > returns initial stats when provided | 1ms | ✅ |
| useFarmerChannel > returns initial payouts when provided | 1ms | ✅ |
| useFarmerChannel > constructs channel name from launcherId | 1ms | ✅ |
| useFarmerChannel > handles null launcherId gracefully | 1ms | ✅ |
| useFarmerChannel > handles empty initial object | 0ms | ✅ |
| useFarmerChannel > does not throw when hook is unmounted | 1ms | ✅ |
| useFarmerChannel > updates state when PartialReceived event is triggered | 1ms | ✅ |
| useFarmerChannel > updates FarmerStats when FarmerStatsUpdated event is triggered | 1ms | ✅ |
| useFarmerChannel > adds payout when PayoutProcessed event is triggered | 1ms | ✅ |
| useFarmerChannel > updates state when PartialReceived event is triggered and stats are null | 1ms | ✅ |
| useFarmerChannel > does not update farmerStats points when new_total_points is undefined | 1ms | ✅ |

### ✅ usePoolStats.test.jsx (10 tests)

| Test | Time | Result |
|------|------|--------|
| usePoolStats > returns default null/empty values when no initial data | 8ms | ✅ |
| usePoolStats > returns initial globalStats | 1ms | ✅ |
| usePoolStats > returns initial recentBlocks | 1ms | ✅ |
| usePoolStats > returns initial rankings as leaderboard | 1ms | ✅ |
| usePoolStats > handles empty initial object | 1ms | ✅ |
| usePoolStats > does not throw when hook is unmounted | 1ms | ✅ |
| usePoolStats > updates poolStats on PoolStatsUpdated event | 1ms | ✅ |
| usePoolStats > adds new block on NewBlockFound event | 1ms | ✅ |
| usePoolStats > updates leaderboard on LeaderboardUpdated event | 1ms | ✅ |
| usePoolStats > does not update leaderboard if rankings is missing in LeaderboardUpdated event | 1ms | ✅ |

### ✅ useWsGlow.test.jsx (7 tests)

| Test | Time | Result |
|------|------|--------|
| useWsGlow > returns empty string on initial mount | 8ms | ✅ |
| useWsGlow > returns glow class when value changes | 2ms | ✅ |
| useWsGlow > glow fades after default duration (1500ms) | 1ms | ✅ |
| useWsGlow > glow fades after custom duration | 1ms | ✅ |
| useWsGlow > uses custom color in class name | 1ms | ✅ |
| useWsGlow > re-triggers glow on rapid successive changes | 1ms | ✅ |
| useWsGlow > does not glow when value stays the same | 1ms | ✅ |

### ✅ Login.test.jsx (9 tests)

| Test | Time | Result |
|------|------|--------|
| Admin/Login Component > renders the login form correctly | 237ms | ✅ |
| Admin/Login Component > displays status message if provided | 10ms | ✅ |
| Admin/Login Component > updates email on input | 10ms | ✅ |
| Admin/Login Component > updates password on input | 12ms | ✅ |
| Admin/Login Component > updates remember checkbox on click | 9ms | ✅ |
| Admin/Login Component > submits the form to admin.login route | 85ms | ✅ |
| Admin/Login Component > disables the submit button while processing | 48ms | ✅ |
| Admin/Login Component > displays validation errors | 10ms | ✅ |
| Admin/Login Component > clears the password field on unmount | 5ms | ✅ |

