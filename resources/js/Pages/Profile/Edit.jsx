import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head } from '@inertiajs/react';
import { useTheme } from '@/Contexts/ThemeContext';
import DeleteUserForm from './Partials/DeleteUserForm';
import UpdateProfileInformationForm from './Partials/UpdateProfileInformationForm';
import UpdatePoolSettingsForm from './Partials/UpdatePoolSettingsForm';
import ProfilePictureForm from './Partials/ProfilePictureForm';
import PayoutDownloadForm from './Partials/PayoutDownloadForm';

export default function Edit({ mustVerifyEmail, status }) {
    const { currentTheme } = useTheme();
    const c = currentTheme.colors;

    return (
        <AuthenticatedLayout
            header={
                <h2 className={`text-xl font-bold leading-tight ${currentTheme.text} uppercase tracking-widest`}>
                    &gt; USER_PROFILE_CONFIG
                </h2>
            }
        >
            <Head title="Profile" />

            <div className={`py-12 ${currentTheme.bg} min-h-screen`}>
                <div className="mx-auto max-w-7xl sm:px-6 lg:px-8">
                    <div className="lg:grid lg:grid-cols-5 lg:gap-6">

                        {/* Left Column — Settings (3/5 width) */}
                        <div className="lg:col-span-3 space-y-6">
                            {/* Pool Settings */}
                            <div className={`bg-black border ${currentTheme.border800} p-4`} style={{ boxShadow: `0 0 10px ${c.glow}` }}>
                                <UpdatePoolSettingsForm className="max-w-xl" />
                            </div>

                            {/* Contact Protocols */}
                            <div className={`bg-black border ${currentTheme.border800} p-4`} style={{ boxShadow: `0 0 10px ${c.glow}` }}>
                                <UpdateProfileInformationForm
                                    mustVerifyEmail={mustVerifyEmail}
                                    status={status}
                                    className="max-w-xl"
                                />
                            </div>

                            {/* Delete Account */}
                            <div className={`bg-black border ${currentTheme.border800} p-4`} style={{ boxShadow: `0 0 10px ${c.glow}` }}>
                                <DeleteUserForm className="max-w-xl" />
                            </div>
                        </div>

                        {/* Right Column — Profile Picture + Payouts (2/5 width) */}
                        <div className="lg:col-span-2 space-y-6 mt-6 lg:mt-0">
                            {/* Profile Picture */}
                            <div className={`bg-black border ${currentTheme.border800} p-4`} style={{ boxShadow: `0 0 10px ${c.glow}` }}>
                                <ProfilePictureForm />
                            </div>

                            {/* Payout Downloads */}
                            <div className={`bg-black border ${currentTheme.border800} p-4`} style={{ boxShadow: `0 0 10px ${c.glow}` }}>
                                <PayoutDownloadForm />
                            </div>
                        </div>

                    </div>
                </div>
            </div>
        </AuthenticatedLayout>
    );
}
