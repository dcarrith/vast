import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import Modal from '@/Components/Modal';

describe('Modal', () => {
    it('does not render children when show=false', () => {
        render(
            <Modal show={false}>
                <p>Modal Content</p>
            </Modal>
        );
        expect(screen.queryByText('Modal Content')).not.toBeInTheDocument();
    });

    it('renders children when show=true', () => {
        render(
            <Modal show={true}>
                <p>Modal Content</p>
            </Modal>
        );
        expect(screen.getByText('Modal Content')).toBeInTheDocument();
    });

    it('renders the dialog element when show=true', () => {
        render(
            <Modal show={true}>
                <p>Content</p>
            </Modal>
        );
        expect(screen.getByRole('dialog')).toBeInTheDocument();
    });

    it('has closeable behavior wired', () => {
        const onClose = vi.fn();
        render(
            <Modal show={true} closeable={true} onClose={onClose}>
                <p>Content</p>
            </Modal>
        );
        expect(screen.getByRole('dialog')).toBeInTheDocument();
    });

    it('renders with default maxWidth', () => {
        render(
            <Modal show={true}>
                <p>Default Content</p>
            </Modal>
        );
        expect(screen.getByText('Default Content')).toBeInTheDocument();
    });

    it('renders with sm maxWidth', () => {
        render(
            <Modal show={true} maxWidth="sm">
                <p>Small Modal</p>
            </Modal>
        );
        expect(screen.getByText('Small Modal')).toBeInTheDocument();
    });

    it('renders with lg maxWidth', () => {
        render(
            <Modal show={true} maxWidth="lg">
                <p>Large Modal</p>
            </Modal>
        );
        expect(screen.getByText('Large Modal')).toBeInTheDocument();
    });

    it('renders with xl maxWidth', () => {
        render(
            <Modal show={true} maxWidth="xl">
                <p>XL Modal</p>
            </Modal>
        );
        expect(screen.getByText('XL Modal')).toBeInTheDocument();
    });

    it('does not crash when closeable=false', () => {
        const onClose = vi.fn();
        render(
            <Modal show={true} closeable={false} onClose={onClose}>
                <p>Non-closeable</p>
            </Modal>
        );
        expect(screen.getByText('Non-closeable')).toBeInTheDocument();
    });

    it('calls onClose when closeable is true and Escape is pressed', async () => {
        const onClose = vi.fn();
        const user = userEvent.setup();
        render(
            <Modal show={true} closeable={true} onClose={onClose}>
                <p>Content</p>
            </Modal>
        );

        // Wait for Headless UI to mount
        expect(screen.getByRole('dialog')).toBeInTheDocument();

        await user.keyboard('{Escape}');
        expect(onClose).toHaveBeenCalled();
    });

    it('does not call onClose when closeable is false and Escape is pressed', async () => {
        const onClose = vi.fn();
        const user = userEvent.setup();
        render(
            <Modal show={true} closeable={false} onClose={onClose}>
                <p>Content</p>
            </Modal>
        );

        expect(screen.getByRole('dialog')).toBeInTheDocument();

        await user.keyboard('{Escape}');
        expect(onClose).not.toHaveBeenCalled();
    });

    it('uses default onClose if not provided', async () => {
        const user = userEvent.setup();
        render(
            <Modal show={true} closeable={true}>
                <p>Content</p>
            </Modal>
        );

        expect(screen.getByRole('dialog')).toBeInTheDocument();
        await user.keyboard('{Escape}');
        // Testing that execution reaches here without throwing an error
        expect(screen.getByRole('dialog')).toBeInTheDocument();
    });
});
