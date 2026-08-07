import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import Dropdown from '@/Components/Dropdown';

describe('Dropdown', () => {
    beforeAll(() => {
        // Mock getBoundingClientRect so parent logic works in jsdom
        Element.prototype.getBoundingClientRect = vi.fn(() => ({
            width: 100,
            height: 100,
            top: 0,
            left: 0,
            bottom: 0,
            right: 0,
        }));
        Element.prototype.closest = vi.fn(function () {
            return this; // Return self or a dummy element so `parent` is truthy
        });
    });

    it('renders trigger children', () => {
        render(
            <Dropdown>
                <Dropdown.Trigger>
                    <button>Open Menu</button>
                </Dropdown.Trigger>
                <Dropdown.Content>
                    <Dropdown.Link href="/profile">Profile</Dropdown.Link>
                </Dropdown.Content>
            </Dropdown>
        );
        expect(screen.getByText('Open Menu')).toBeInTheDocument();
    });

    it('renders trigger as a button', () => {
        render(
            <Dropdown>
                <Dropdown.Trigger>
                    <button>Open Menu</button>
                </Dropdown.Trigger>
                <Dropdown.Content>
                    <Dropdown.Link href="/profile">Profile</Dropdown.Link>
                </Dropdown.Content>
            </Dropdown>
        );
        expect(screen.getByRole('button', { name: 'Open Menu' })).toBeInTheDocument();
    });

    it('toggles dropdown open on trigger click', () => {
        render(
            <Dropdown>
                <Dropdown.Trigger>
                    <button>Open Menu</button>
                </Dropdown.Trigger>
                <Dropdown.Content>
                    <Dropdown.Link href="/profile">Profile</Dropdown.Link>
                </Dropdown.Content>
            </Dropdown>
        );
        fireEvent.click(screen.getByText('Open Menu'));
        expect(screen.getByText('Profile')).toBeInTheDocument();
    });

    it('renders Dropdown.Link as an anchor', () => {
        render(
            <Dropdown>
                <Dropdown.Trigger>
                    <button>Open Menu</button>
                </Dropdown.Trigger>
                <Dropdown.Content>
                    <Dropdown.Link href="/profile">Profile</Dropdown.Link>
                    <Dropdown.Link href="/logout">Logout</Dropdown.Link>
                </Dropdown.Content>
            </Dropdown>
        );
        fireEvent.click(screen.getByText('Open Menu'));
        const profileLink = screen.getByText('Profile');
        expect(profileLink.tagName).toBe('A');
        expect(profileLink).toHaveAttribute('href', '/profile');
    });

    it('applies custom className to Dropdown.Link', () => {
        render(
            <Dropdown>
                <Dropdown.Trigger>
                    <button>Open Menu</button>
                </Dropdown.Trigger>
                <Dropdown.Content>
                    <Dropdown.Link href="/profile" className="text-red-500">Profile</Dropdown.Link>
                </Dropdown.Content>
            </Dropdown>
        );
        fireEvent.click(screen.getByText('Open Menu'));
        expect(screen.getByText('Profile').className).toContain('text-red-500');
    });

    it('Dropdown.Content uses default width class w-48', () => {
        const { container } = render(
            <Dropdown>
                <Dropdown.Trigger>
                    <button>Open Menu</button>
                </Dropdown.Trigger>
                <Dropdown.Content>
                    <Dropdown.Link href="/profile">Profile</Dropdown.Link>
                </Dropdown.Content>
            </Dropdown>
        );
        fireEvent.click(screen.getByText('Open Menu'));
        const portalContent = document.querySelector('.w-48');
        expect(portalContent).toBeInTheDocument();
    });

    it('Dropdown.Content uses empty width class when width is not 48', () => {
        const { container } = render(
            <Dropdown>
                <Dropdown.Trigger>
                    <button>Open Menu</button>
                </Dropdown.Trigger>
                <Dropdown.Content width="64">
                    <Dropdown.Link href="/profile">Profile</Dropdown.Link>
                </Dropdown.Content>
            </Dropdown>
        );
        fireEvent.click(screen.getByText('Open Menu'));
        const portalContent = document.querySelector('.w-48');
        expect(portalContent).not.toBeInTheDocument();
    });

    it('closes dropdown when clicking the background overlay', () => {
        render(
            <Dropdown>
                <Dropdown.Trigger>
                    <button>Open Menu</button>
                </Dropdown.Trigger>
                <Dropdown.Content>
                    <Dropdown.Link href="/profile">Profile</Dropdown.Link>
                </Dropdown.Content>
            </Dropdown>
        );
        fireEvent.click(screen.getByText('Open Menu'));
        expect(screen.getByText('Profile')).toBeInTheDocument();

        const overlay = document.querySelector('.z-\\[998\\]');
        expect(overlay).toBeInTheDocument();
        fireEvent.click(overlay);

        expect(document.querySelector('.z-\\[998\\]')).not.toBeInTheDocument();
    });

    it('closes dropdown when clicking the content wrapper', () => {
        render(
            <Dropdown>
                <Dropdown.Trigger>
                    <button>Open Menu</button>
                </Dropdown.Trigger>
                <Dropdown.Content align="left" width="48">
                    <Dropdown.Link href="/profile">Profile</Dropdown.Link>
                </Dropdown.Content>
            </Dropdown>
        );
        fireEvent.click(screen.getByText('Open Menu'));

        const contentWrapper = document.querySelector('.z-\\[999\\]');
        expect(contentWrapper).toBeInTheDocument();
        fireEvent.click(contentWrapper);
    });

    it('does not error if trigger parent is not found', () => {
        Element.prototype.closest = vi.fn(() => null);
        render(
            <Dropdown>
                <Dropdown.Trigger>
                    <button>Open Menu</button>
                </Dropdown.Trigger>
                <Dropdown.Content>
                    <Dropdown.Link href="/profile">Profile</Dropdown.Link>
                </Dropdown.Content>
            </Dropdown>
        );
        fireEvent.click(screen.getByText('Open Menu'));

        // Output should not crash. Now restore closest.
        Element.prototype.closest = vi.fn(function () {
            return this;
        });
    });
});
