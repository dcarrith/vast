import DangerButton from '@/Components/DangerButton';
import Modal from '@/Components/Modal';
import SecondaryButton from '@/Components/SecondaryButton';
import { useForm } from '@inertiajs/react';
import { useState } from 'react';
import { useTheme } from '@/Contexts/ThemeContext';

export default function DeleteUserForm({ className = '' }) {
    const { currentTheme } = useTheme();
    const [confirmingUserDeletion, setConfirmingUserDeletion] = useState(false);
    const {
        delete: destroy,
        processing,
        reset,
        clearErrors,
    } = useForm();

    const confirmUserDeletion = () => {
        setConfirmingUserDeletion(true);
    };

    const deleteUser = (e) => {
        e.preventDefault();

        destroy(route('profile.destroy'), {
            preserveScroll: true,
            onSuccess: () => closeModal(),
            onFinish: () => reset(),
        });
    };

    const closeModal = () => {
        setConfirmingUserDeletion(false);

        clearErrors();
        reset();
    };

    return (
        <section className={`space-y-6 ${className}`}>
            <header>
                <h2 className={`text-lg font-medium ${currentTheme.text} font-mono`}>
                    DELETE_ACCOUNT
                </h2>

                <p className={`mt-1 text-sm ${currentTheme.textDim}`}>
                    Once your account is deleted, all of its resources and data
                    will be permanently deleted. Before deleting your account,
                    please download any data or information that you wish to
                    retain.
                </p>
            </header>

            <DangerButton onClick={confirmUserDeletion}>
                Delete Account
            </DangerButton>

            <Modal show={confirmingUserDeletion} onClose={closeModal}>
                <form onSubmit={deleteUser} className="p-6">
                    <h2 className={`text-lg font-medium ${currentTheme.text} font-mono`}>
                        Are you sure you want to delete your account?
                    </h2>

                    <p className={`mt-1 text-sm ${currentTheme.textDim}`}>
                        Once your account is deleted, all of its resources and
                        data will be permanently deleted. Please confirm you
                        would like to permanently delete your account.
                    </p>

                    <div className="mt-6 flex justify-end">
                        <SecondaryButton onClick={closeModal}>
                            Cancel
                        </SecondaryButton>

                        <DangerButton className="ms-3" disabled={processing}>
                            Delete Account
                        </DangerButton>
                    </div>
                </form>
            </Modal>
        </section>
    );
}
