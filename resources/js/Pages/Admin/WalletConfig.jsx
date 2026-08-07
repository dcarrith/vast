import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head, Link, useForm, router } from '@inertiajs/react';
import { Terminal, Save, Wifi, WifiOff, Server, Cloud, Monitor, Activity } from 'lucide-react';
import { useState } from 'react';
import { useTheme } from '@/Contexts/ThemeContext';

const InputField = ({ label, name, type = 'text', help, value, onChange, theme, ...props }) => (
    <div className="flex flex-col gap-1">
        <label className={`text-[10px] ${theme.text600} uppercase tracking-[0.2em] font-bold`}>{label}</label>
        <input
            type={type}
            value={value}
            onChange={onChange}
            className={`bg-black border ${theme.inputBorder} ${theme.inputText} font-mono text-sm px-4 py-2.5 ${theme.focusBorder} focus:outline-none focus:ring-0 transition-colors rounded-none`}
            {...props}
        />
        {help && <span className={`text-[10px] ${theme.textMuted} font-mono`}>{help}</span>}
    </div>
);

export default function WalletConfig({ auth, config, connectionStatus }) {
    const { currentTheme } = useTheme();
    const [testResult, setTestResult] = useState(connectionStatus);
    const [testing, setTesting] = useState(false);

    const { data, setData, post, processing, recentlySuccessful } = useForm({
        wallet_type: config.wallet_type ?? 'sage',
        wallet_host: config.wallet_host ?? 'localhost',
        wallet_port: config.wallet_port ?? 9256,
        wallet_fingerprint: config.wallet_fingerprint ?? '',
        wallet_ssl_cert_path: config.wallet_ssl_cert_path ?? '',
        wallet_ssl_key_path: config.wallet_ssl_key_path ?? '',
        wallet_verify_ssl: config.wallet_verify_ssl ?? false,
        wallet_k8s_namespace: config.wallet_k8s_namespace ?? 'chia',
        wallet_k8s_service: config.wallet_k8s_service ?? 'chia-wallet',
    });

    const submit = (e) => {
        e.preventDefault();
        post(route('admin.wallet.update'));
    };

    const testConnection = async () => {
        setTesting(true);
        try {
            const response = await fetch(route('admin.wallet.test'), {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'X-CSRF-TOKEN': document.querySelector('meta[name="csrf-token"]')?.content,
                },
            });
            const result = await response.json();
            setTestResult(result);
        } catch (e) {
            setTestResult({ connected: false, error: e.message });
        }
        setTesting(false);
    };

    const walletTypes = [
        { value: 'sage', label: 'SAGE WALLET', icon: Monitor, description: 'Local Sage wallet (localhost)' },
        { value: 'k8s_chia_wallet', label: 'K8S CHIA WALLET', icon: Server, description: 'Kubernetes-hosted Chia wallet' },
        { value: 'chia_cloud', label: 'CHIA CLOUD', icon: Cloud, description: 'Chia Cloud Wallet API (coming soon)' },
    ];

    return (
        <AuthenticatedLayout header={null}>
            <Head title="Wallet Configuration" />

            <div className={`min-h-screen ${currentTheme.bg} font-mono ${currentTheme.selection}`}>

                {/* Admin Navbar */}
                <nav className={`border-b ${currentTheme.border800} bg-black/90 backdrop-blur sticky top-0 z-50`}>
                    <div className="max-w-7xl mx-auto px-6 h-16 flex justify-between items-center">
                        <div className="flex items-center gap-4">
                            <Terminal className={`w-6 h-6 ${currentTheme.text}`} />
                            <span className={`text-lg font-bold ${currentTheme.text} tracking-wider`}>
                                VAST<span className="opacity-50">ADMIN</span>
                                <span className={`text-xs ml-2 ${currentTheme.textMuted} uppercase`}>[ wallet_config ]</span>
                            </span>
                        </div>
                        <div className="flex items-center gap-4 text-xs font-mono">
                            <Link href={route('admin.dashboard')} className={`${currentTheme.textDim} ${currentTheme.hoverText500} transition-colors`}>DASHBOARD</Link>
                            <Link href={route('admin.settings')} className={`${currentTheme.textDim} ${currentTheme.hoverText500} transition-colors`}>SETTINGS</Link>
                            <Link href={route('admin.wallet')} className={`${currentTheme.text} border-b ${currentTheme.border500} pb-0.5`}>WALLET</Link>
                            <Link href={route('admin.payouts')} className={`${currentTheme.textDim} ${currentTheme.hoverText500} transition-colors`}>PAYOUTS</Link>
                            <Link href={route('admin.cost-report')} className={`${currentTheme.textDim} ${currentTheme.hoverText500} transition-colors`}>COSTS</Link>
                            <Link href={route('admin.queue')} className={`${currentTheme.textDim} ${currentTheme.hoverText500} transition-colors flex items-center gap-1`}>
                                QUEUE <Activity size={10} />
                            </Link>
                            <Link href={route('dashboard')} className={`${currentTheme.textMuted} ${currentTheme.hoverText500} transition-colors`}>← POOL</Link>
                        </div>
                    </div>
                </nav>

                <main className="max-w-4xl mx-auto px-6 py-8">

                    {/* Success Banner */}
                    {recentlySuccessful && (
                        <div className={`mb-6 border ${currentTheme.border500} ${currentTheme.bg900_20} p-4 ${currentTheme.text} text-xs font-mono flex items-center gap-2`}>
                            <div className={`w-2 h-2 ${currentTheme.bg500} rounded-full`} />
                            WALLET CONFIGURATION SAVED
                        </div>
                    )}

                    {/* Connection Status */}
                    <div className={`mb-6 border p-4 flex justify-between items-center ${testResult?.connected
                        ? `${currentTheme.border500} ${currentTheme.bg900_10}`
                        : 'border-red-800 bg-red-900/10'
                        }`}>
                        <div className="flex items-center gap-3">
                            {testResult?.connected
                                ? <Wifi className={`w-5 h-5 ${currentTheme.text}`} />
                                : <WifiOff className="w-5 h-5 text-red-500" />
                            }
                            <div>
                                <span className={`text-sm font-bold ${testResult?.connected ? currentTheme.text : 'text-red-500'}`}>
                                    {testResult?.connected ? 'CONNECTED' : 'DISCONNECTED'}
                                </span>
                                {testResult?.connected && testResult.balance_xch !== undefined && (
                                    <span className={`${currentTheme.textDim} text-xs ml-4`}>
                                        Balance: {testResult.balance_xch} XCH
                                    </span>
                                )}
                                {!testResult?.connected && testResult?.error && (
                                    <p className="text-red-700 text-xs mt-1">{testResult.error}</p>
                                )}
                            </div>
                        </div>
                        <button
                            onClick={testConnection}
                            disabled={testing}
                            className={`px-4 py-2 border ${currentTheme.border800} ${currentTheme.text600} text-xs uppercase tracking-wider ${currentTheme.bgHover} transition-colors disabled:opacity-50`}
                        >
                            {testing ? 'TESTING...' : 'TEST CONNECTION'}
                        </button>
                    </div>

                    <form onSubmit={submit}>

                        {/* Wallet Type Selector */}
                        <div className={`border ${currentTheme.border800} bg-black p-6 mb-6`}>
                            <h3 className={`text-xs ${currentTheme.text} tracking-[0.2em] uppercase font-bold mb-6`}>
                                WALLET TYPE
                            </h3>
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                {walletTypes.map(({ value, label, icon: Icon, description }) => (
                                    <button
                                        key={value}
                                        type="button"
                                        onClick={() => setData('wallet_type', value)}
                                        className={`p-4 border text-left transition-all ${data.wallet_type === value
                                            ? `${currentTheme.border500} ${currentTheme.bg900_20}`
                                            : `${currentTheme.border900} ${currentTheme.hoverBorder}`
                                            } ${value === 'chia_cloud' ? 'opacity-50 cursor-not-allowed' : ''}`}
                                        disabled={value === 'chia_cloud'}
                                    >
                                        <Icon className={`w-5 h-5 mb-2 ${data.wallet_type === value ? currentTheme.text : currentTheme.textMuted}`} />
                                        <p className={`text-xs font-bold tracking-wider ${data.wallet_type === value ? currentTheme.text : currentTheme.textDim}`}>
                                            {label}
                                        </p>
                                        <p className={`text-[10px] ${currentTheme.textMuted} mt-1`}>{description}</p>
                                    </button>
                                ))}
                            </div>
                        </div>

                        {/* Connection Settings */}
                        <div className={`border ${currentTheme.border800} bg-black p-6 mb-6`}>
                            <h3 className={`text-xs ${currentTheme.text} tracking-[0.2em] uppercase font-bold mb-6`}>
                                CONNECTION SETTINGS
                            </h3>

                            {data.wallet_type === 'k8s_chia_wallet' ? (
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                    <InputField
                                        label="K8s Service Name"
                                        name="wallet_k8s_service"
                                        value={data.wallet_k8s_service}
                                        onChange={(e) => setData('wallet_k8s_service', e.target.value)}
                                        theme={currentTheme}
                                        placeholder="chia-wallet"
                                        help="Kubernetes Service name"
                                    />
                                    <InputField
                                        label="K8s Namespace"
                                        name="wallet_k8s_namespace"
                                        value={data.wallet_k8s_namespace}
                                        onChange={(e) => setData('wallet_k8s_namespace', e.target.value)}
                                        theme={currentTheme}
                                        placeholder="chia"
                                        help="Kubernetes namespace"
                                    />
                                    <InputField
                                        label="Port"
                                        name="wallet_port"
                                        type="number"
                                        value={data.wallet_port}
                                        onChange={(e) => setData('wallet_port', parseInt(e.target.value))}
                                        theme={currentTheme}
                                        min="1"
                                        max="65535"
                                    />
                                    <InputField
                                        label="Wallet Fingerprint"
                                        name="wallet_fingerprint"
                                        value={data.wallet_fingerprint}
                                        onChange={(e) => setData('wallet_fingerprint', e.target.value)}
                                        theme={currentTheme}
                                        placeholder="Optional"
                                    />
                                </div>
                            ) : (
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                    <InputField
                                        label="Host"
                                        name="wallet_host"
                                        value={data.wallet_host}
                                        onChange={(e) => setData('wallet_host', e.target.value)}
                                        theme={currentTheme}
                                        placeholder="localhost"
                                    />
                                    <InputField
                                        label="Port"
                                        name="wallet_port"
                                        type="number"
                                        value={data.wallet_port}
                                        onChange={(e) => setData('wallet_port', parseInt(e.target.value))}
                                        theme={currentTheme}
                                        min="1"
                                        max="65535"
                                    />
                                    <InputField
                                        label="Wallet Fingerprint"
                                        name="wallet_fingerprint"
                                        value={data.wallet_fingerprint}
                                        onChange={(e) => setData('wallet_fingerprint', e.target.value)}
                                        theme={currentTheme}
                                        placeholder="Optional"
                                    />
                                </div>
                            )}
                        </div>

                        {/* SSL Settings */}
                        <div className={`border ${currentTheme.border800} bg-black p-6 mb-6`}>
                            <h3 className={`text-xs ${currentTheme.text} tracking-[0.2em] uppercase font-bold mb-6`}>
                                SSL / TLS
                            </h3>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                <InputField
                                    label="SSL Certificate Path"
                                    name="wallet_ssl_cert_path"
                                    value={data.wallet_ssl_cert_path}
                                    onChange={(e) => setData('wallet_ssl_cert_path', e.target.value)}
                                    theme={currentTheme}
                                    placeholder="/path/to/wallet/private_wallet.crt"
                                />
                                <InputField
                                    label="SSL Key Path"
                                    name="wallet_ssl_key_path"
                                    value={data.wallet_ssl_key_path}
                                    onChange={(e) => setData('wallet_ssl_key_path', e.target.value)}
                                    theme={currentTheme}
                                    placeholder="/path/to/wallet/private_wallet.key"
                                />
                            </div>
                            <div className="mt-4 flex items-center gap-3">
                                <input
                                    type="checkbox"
                                    id="wallet_verify_ssl"
                                    checked={data.wallet_verify_ssl}
                                    onChange={(e) => setData('wallet_verify_ssl', e.target.checked)}
                                    className={`bg-black border ${currentTheme.inputBorder} ${currentTheme.text} ${currentTheme.focusRing} focus:ring-offset-black rounded-none`}
                                />
                                <label htmlFor="wallet_verify_ssl" className={`text-xs ${currentTheme.text600} font-mono`}>
                                    VERIFY SSL CERTIFICATE (disable for self-signed certs in K8s)
                                </label>
                            </div>
                        </div>

                        {/* Submit */}
                        <div className="flex justify-end">
                            <button
                                type="submit"
                                disabled={processing}
                                className={`flex items-center gap-2 px-6 py-3 bg-black border ${currentTheme.border500} ${currentTheme.text} ${currentTheme.bgHover500} transition-colors font-mono text-sm uppercase tracking-wider disabled:opacity-50`}
                            >
                                <Save size={14} />
                                {processing ? 'SAVING...' : 'SAVE WALLET CONFIG'}
                            </button>
                        </div>
                    </form>
                </main>
            </div>
        </AuthenticatedLayout>
    );
}
