import InputError from '@/Components/InputError';
import InputLabel from '@/Components/InputLabel';
import PrimaryButton from '@/Components/PrimaryButton';
import TextInput from '@/Components/TextInput';
import { Transition } from '@headlessui/react';
import { Link, useForm, usePage } from '@inertiajs/react';
import { useTheme } from '@/Contexts/ThemeContext';

export default function UpdateProfileInformation({
    mustVerifyEmail,
    status,
    className = '',
}) {
    const { currentTheme } = useTheme();
    const user = usePage().props.auth.user;

    const { data, setData, patch, errors, processing, recentlySuccessful } =
        useForm({
            email: user.email || '',
        });

    const submit = (e) => {
        e.preventDefault();

        patch(route('profile.update'));
    };

    return (
        <section className={className}>
            <header>
                <h2 className={`text-lg font-medium ${currentTheme.text} font-mono`}>
                    CONTACT_PROTOCOLS
                </h2>

                <p className={`mt-1 text-sm ${currentTheme.textDim}`}>
                    Update communication endpoints for system notifications.
                </p>
            </header>

            <form onSubmit={submit} className="mt-6 space-y-6">

                <div>
                    <InputLabel htmlFor="email" value="Email" className={`${currentTheme.textDim} font-mono text-xs tracking-wider uppercase`} />

                    <TextInput
                        id="email"
                        type="email"
                        className="mt-1 block w-full"
                        value={data.email}
                        onChange={(e) => setData('email', e.target.value)}
                        required
                        autoComplete="username"
                    />

                    <InputError className="mt-2" message={errors.email} />
                </div>

                {mustVerifyEmail && user.email_verified_at === null && (
                    <div>
                        <p className={`mt-2 text-sm ${currentTheme.textDim}`}>
                            Your email address is unverified.
                            <Link
                                href={route('verification.send')}
                                method="post"
                                as="button"
                                className={`rounded-md text-sm ${currentTheme.linkDim} underline focus:outline-none`}
                            >
                                Click here to re-send the verification email.
                            </Link>
                        </p>

                        {status === 'verification-link-sent' && (
                            <div className={`mt-2 text-sm font-medium ${currentTheme.text}`}>
                                A new verification link has been sent to your
                                email address.
                            </div>
                        )}
                    </div>
                )}

                <div className="flex items-center gap-4">
                    <PrimaryButton disabled={processing} className={`bg-transparent border ${currentTheme.border600} ${currentTheme.text} font-mono uppercase tracking-widest text-xs px-6 py-2 ${currentTheme.bgHover} transition-all`}>Save</PrimaryButton>

                    <Transition
                        show={recentlySuccessful}
                        enter="transition ease-in-out"
                        enterFrom="opacity-0"
                        leave="transition ease-in-out"
                        leaveTo="opacity-0"
                    >
                        <p className={`text-sm ${currentTheme.textDim}`}>
                            Saved.
                        </p>
                    </Transition>
                </div>
            </form>
        </section>
    );
}
