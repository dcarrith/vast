import { useRef, useState } from 'react';
import { useForm, usePage } from '@inertiajs/react';
import InputError from '@/Components/InputError';
import InputLabel from '@/Components/InputLabel';
import TextInput from '@/Components/TextInput';
import { Transition } from '@headlessui/react';
import { useTheme } from '@/Contexts/ThemeContext';
import PixelAvatar from '@/Components/PixelAvatar';

export default function ProfilePictureForm({ className = '' }) {
    const { profilePictureUrl } = usePage().props;
    const user = usePage().props.auth.user;
    const { currentTheme } = useTheme();
    const hasCustomPicture = !!(user.profile_picture || user.nft_pfp_url);

    const [activeTab, setActiveTab] = useState('upload');
    const [previewUrl, setPreviewUrl] = useState(hasCustomPicture ? profilePictureUrl : null);
    const fileInputRef = useRef(null);
    const [isDragging, setIsDragging] = useState(false);

    // Upload form
    const uploadForm = useForm({
        profile_picture: null,
    });

    // NFT form
    const nftForm = useForm({
        nft_id: user.nft_pfp_id || '',
        nft_image_url: user.nft_pfp_url || '',
    });

    const handleFileSelect = (file) => {
        if (file) {
            uploadForm.setData('profile_picture', file);
            const reader = new FileReader();
            reader.onload = (e) => setPreviewUrl(e.target.result);
            reader.readAsDataURL(file);
        }
    };

    const handleDrop = (e) => {
        e.preventDefault();
        setIsDragging(false);
        const file = e.dataTransfer.files[0];
        if (file && file.type.startsWith('image/')) {
            handleFileSelect(file);
        }
    };

    const handleDragOver = (e) => {
        e.preventDefault();
        setIsDragging(true);
    };

    const submitUpload = (e) => {
        e.preventDefault();
        uploadForm.post(route('profile.picture.upload'), {
            forceFormData: true,
            onSuccess: () => {
                uploadForm.reset();
            },
        });
    };

    const submitNft = (e) => {
        e.preventDefault();
        if (nftForm.data.nft_image_url) {
            setPreviewUrl(nftForm.data.nft_image_url);
        }
        nftForm.post(route('profile.nft-pfp'));
    };

    const handleNftUrlChange = (url) => {
        nftForm.setData('nft_image_url', url);
    };

    return (
        <section className={className}>
            <header className={`border-b ${currentTheme.border800} pb-4 mb-6`}>
                <div className="flex items-center justify-between mb-2">
                    <span className={`text-xs ${currentTheme.textMuted} tracking-tighter`}>IMG_MODULE: v1.0.0</span>
                    <div className="flex gap-1">
                        <div className={`w-2 h-2 ${currentTheme.dotBg} animate-pulse`}></div>
                        <span className={`text-[10px] ${currentTheme.text}`}>READY</span>
                    </div>
                </div>
                <h2 className={`text-xl font-bold tracking-[0.2em] ${currentTheme.text} uppercase terminal-glow`}>
                    &gt; PROFILE_PICTURE
                </h2>
            </header>

            {/* Preview */}
            <div className="flex justify-center mb-6">
                <div className="relative group">
                    <div className={`w-32 h-32 rounded-full border-2 ${currentTheme.border500} ${currentTheme.shadowGlow} overflow-hidden bg-black`}>
                        {previewUrl ? (
                            <img
                                src={previewUrl}
                                alt="Profile"
                                className="w-full h-full object-cover"
                                onError={() => setPreviewUrl(null)}
                            />
                        ) : (
                            <PixelAvatar farmerId={user.launcher_id} size={128} />
                        )}
                    </div>
                    <div className={`absolute -bottom-1 -right-1 w-4 h-4 ${currentTheme.dotBg} rounded-full border-2 border-black animate-pulse`}></div>
                </div>
            </div>

            {/* Tab Switcher */}
            <div className={`flex mb-4 border ${currentTheme.border800}`}>
                <button
                    type="button"
                    onClick={() => setActiveTab('upload')}
                    className={`flex-1 py-2 text-xs font-mono uppercase tracking-widest transition-all ${activeTab === 'upload'
                        ? `${currentTheme.bg500_10} ${currentTheme.textBright} border-b-2 ${currentTheme.border500}`
                        : `${currentTheme.textDim} ${currentTheme.hoverText500} ${currentTheme.bgHover500}`
                        }`}
                >
                    [ UPLOAD ]
                </button>
                <button
                    type="button"
                    onClick={() => setActiveTab('nft')}
                    className={`flex-1 py-2 text-xs font-mono uppercase tracking-widest transition-all ${activeTab === 'nft'
                        ? `${currentTheme.bg500_10} ${currentTheme.textBright} border-b-2 ${currentTheme.border500}`
                        : `${currentTheme.textDim} ${currentTheme.hoverText500} ${currentTheme.bgHover500}`
                        }`}
                >
                    [ NFT_PFP ]
                </button>
            </div>

            {/* Upload Tab */}
            {activeTab === 'upload' && (
                <form onSubmit={submitUpload} className="space-y-4">
                    <div
                        onDrop={handleDrop}
                        onDragOver={handleDragOver}
                        onDragLeave={() => setIsDragging(false)}
                        onClick={() => fileInputRef.current?.click()}
                        className={`border-2 border-dashed p-6 text-center cursor-pointer transition-all ${isDragging
                            ? `${currentTheme.activeBorder} ${currentTheme.bg500_10} ${currentTheme.activeShadow}`
                            : `${currentTheme.border800} ${currentTheme.hoverBorder} ${currentTheme.bgHover500}`
                            }`}
                    >
                        <div className={`${currentTheme.text600} text-sm font-mono uppercase truncate px-2 w-full block`} title={uploadForm.data.profile_picture?.name}>
                            {uploadForm.data.profile_picture
                                ? `✓ FILE_LOADED: ${uploadForm.data.profile_picture.name}`
                                : '↑ DRAG_DROP_IMAGE // CLICK_TO_BROWSE'}
                        </div>
                        <p className={`text-[10px] ${currentTheme.textMuted} mt-2 uppercase tracking-tight`}>
                            MAX_SIZE: 10MB // FORMATS: JPG, PNG, GIF, WEBP
                        </p>
                        <input
                            ref={fileInputRef}
                            type="file"
                            className="hidden"
                            accept="image/jpeg,image/png,image/gif,image/webp"
                            onChange={(e) => handleFileSelect(e.target.files[0])}
                        />
                    </div>

                    <InputError message={uploadForm.errors.profile_picture} />

                    <div className="flex items-center gap-4">
                        <button
                            type="submit"
                            disabled={uploadForm.processing || !uploadForm.data.profile_picture}
                            className={`w-full border-2 ${currentTheme.border500} ${currentTheme.bg500_10} ${currentTheme.bgHover500} ${currentTheme.text} p-3 transition-all uppercase tracking-[0.3em] font-bold text-xs disabled:opacity-30 disabled:cursor-not-allowed relative overflow-hidden`}
                        >
                            <span className="relative z-10">[ UPLOAD_PFP ]</span>
                            <div className={`absolute top-0 right-0 w-2 h-2 border-t border-r ${currentTheme.border500}`}></div>
                            <div className={`absolute bottom-0 left-0 w-2 h-2 border-b border-l ${currentTheme.border500}`}></div>
                        </button>

                        <Transition
                            show={uploadForm.recentlySuccessful}
                            enter="transition ease-in-out"
                            enterFrom="opacity-0"
                            leave="transition ease-in-out"
                            leaveTo="opacity-0"
                        >
                            <p className={`text-sm ${currentTheme.textBright} font-mono`}>[ SAVED ]</p>
                        </Transition>
                    </div>
                </form>
            )}

            {/* NFT Tab */}
            {activeTab === 'nft' && (
                <form onSubmit={submitNft} className="space-y-4">
                    <div className="space-y-2">
                        <InputLabel htmlFor="nft_id" value="NFT_COIN_ID" className={`${currentTheme.text} tracking-widest uppercase text-xs`} />
                        <TextInput
                            id="nft_id"
                            type="text"
                            className="w-full font-mono text-xs"
                            placeholder="nft1..."
                            value={nftForm.data.nft_id}
                            onChange={(e) => nftForm.setData('nft_id', e.target.value)}
                        />
                        <InputError message={nftForm.errors.nft_id} />
                    </div>

                    <div className="space-y-2">
                        <InputLabel htmlFor="nft_image_url" value="NFT_IMAGE_URL" className={`${currentTheme.text} tracking-widest uppercase text-xs`} />
                        <TextInput
                            id="nft_image_url"
                            type="url"
                            className="w-full font-mono text-xs"
                            placeholder="https://nft.storage/..."
                            value={nftForm.data.nft_image_url}
                            onChange={(e) => handleNftUrlChange(e.target.value)}
                        />
                        <InputError message={nftForm.errors.nft_image_url} />
                        <p className={`text-[10px] ${currentTheme.text600} uppercase tracking-tighter`}>
                            Paste your NFT image URL from your wallet's NFT collection.
                        </p>
                    </div>

                    {/* NFT Preview */}
                    {nftForm.data.nft_image_url && (
                        <div className={`border ${currentTheme.border800} p-3`}>
                            <p className={`text-[10px] ${currentTheme.text600} uppercase mb-2`}>NFT_PREVIEW:</p>
                            <div className={`w-20 h-20 mx-auto border ${currentTheme.textDim} overflow-hidden bg-black`}>
                                <img
                                    src={nftForm.data.nft_image_url}
                                    alt="NFT Preview"
                                    className="w-full h-full object-cover"
                                    onError={(e) => { e.target.style.display = 'none'; }}
                                />
                            </div>
                        </div>
                    )}

                    <div className="flex items-center gap-4">
                        <button
                            type="submit"
                            disabled={nftForm.processing || !nftForm.data.nft_id || !nftForm.data.nft_image_url}
                            className={`w-full border-2 ${currentTheme.border500} ${currentTheme.bg500_10} ${currentTheme.bgHover500} ${currentTheme.text} p-3 transition-all uppercase tracking-[0.3em] font-bold text-xs disabled:opacity-30 disabled:cursor-not-allowed relative overflow-hidden`}
                        >
                            <span className="relative z-10">[ SET_NFT_PFP ]</span>
                            <div className={`absolute top-0 right-0 w-2 h-2 border-t border-r ${currentTheme.border500}`}></div>
                            <div className={`absolute bottom-0 left-0 w-2 h-2 border-b border-l ${currentTheme.border500}`}></div>
                        </button>

                        <Transition
                            show={nftForm.recentlySuccessful}
                            enter="transition ease-in-out"
                            enterFrom="opacity-0"
                            leave="transition ease-in-out"
                            leaveTo="opacity-0"
                        >
                            <p className={`text-sm ${currentTheme.textBright} font-mono`}>[ SAVED ]</p>
                        </Transition>
                    </div>
                </form>
            )}

            {/* Technical footer */}
            <div className={`pt-4 opacity-20 text-[10px] space-y-1 font-mono ${currentTheme.text} border-t ${currentTheme.borderDim} mt-6`}>
                <p>&gt; IDENTITY_MODULE_LOADED</p>
                <p>&gt; PFP_RESOLVER: UPLOAD → NFT → IDENTICON</p>
            </div>
        </section>
    );
}
