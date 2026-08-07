import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import ProfilePictureForm from '@/Pages/Profile/Partials/ProfilePictureForm';
import { ThemeProvider } from '@/Contexts/ThemeContext';
import * as InertiaReact from '@inertiajs/react';

// Mock usePage
vi.mock('@inertiajs/react', async () => {
    const actual = await vi.importActual('@inertiajs/react');
    return {
        ...actual,
        usePage: vi.fn(),
        useForm: vi.fn(),
    };
});

// Mock PixelAvatar
vi.mock('@/Components/PixelAvatar', () => ({
    default: ({ farmerId }) => <div data-testid="pixel-avatar">Avatar {farmerId}</div>
}));

describe('ProfilePictureForm', () => {
    let mockUseForm;

    beforeEach(() => {
        vi.clearAllMocks();

        InertiaReact.usePage.mockReturnValue({
            props: {
                auth: {
                    user: {
                        id: 1,
                        name: 'Test User',
                        launcher_id: 'test_launcher',
                        profile_picture: null,
                        nft_pfp_id: null,
                        nft_pfp_url: null,
                    }
                },
                profilePictureUrl: null,
            }
        });

        mockUseForm = {
            data: { profile_picture: null, nft_id: '', nft_image_url: '' },
            setData: vi.fn(),
            post: vi.fn(),
            processing: false,
            errors: {},
            reset: vi.fn(),
            recentlySuccessful: false,
        };

        InertiaReact.useForm.mockReturnValue(mockUseForm);
    });

    const renderComponent = () => {
        return render(
            <ThemeProvider>
                <ProfilePictureForm />
            </ThemeProvider>
        );
    };

    it('renders the upload tab by default', () => {
        renderComponent();
        expect(screen.getByText('↑ DRAG_DROP_IMAGE // CLICK_TO_BROWSE')).toBeInTheDocument();
    });

    it('displays the filename correctly and prevents overflow when a file is selected', async () => {
        const veryLongFileName = 'this-is-a-very-long-file-name-that-should-be-truncated-because-it-will-extend-beyond-the-container-boundary.jpg';
        const file = new File(['dummy content'], veryLongFileName, { type: 'image/jpeg' });

        // Update mock to simulate having selected a file
        mockUseForm.data.profile_picture = file;

        renderComponent();

        const fileLoadedText = screen.getByText(`✓ FILE_LOADED: ${veryLongFileName}`);
        expect(fileLoadedText).toBeInTheDocument();

        // Ensure that the truncate classes are present to prevent overflow
        expect(fileLoadedText).toHaveClass('truncate');
        expect(fileLoadedText).toHaveClass('w-full');
        expect(fileLoadedText).toHaveClass('block');

        // Ensure title attribute is set for tooltip due to truncation
        expect(fileLoadedText).toHaveAttribute('title', veryLongFileName);
    });
});
