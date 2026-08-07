import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import Login from '../../../Pages/Admin/Login';
import * as InertiaReact from '@inertiajs/react';
import { ThemeProvider } from '../../../Contexts/ThemeContext';

vi.mock('@inertiajs/react', async (importOriginal) => {
    const actual = await importOriginal();
    return {
        ...actual,
        useForm: vi.fn(),
        usePage: vi.fn().mockReturnValue({ props: { auth: { user: null } } }),
        Head: vi.fn().mockImplementation(({ title }) => <title>{title}</title>),
    };
});

// Mock the route helper globally
global.route = vi.fn((name) => `/${name.replace('.', '/')}`);

describe('Admin/Login Component', () => {
    let mockData, mockSetData, mockPost, mockReset;

    beforeEach(() => {
        mockData = { email: '', password: '', remember: false };
        mockSetData = vi.fn((key, value) => {
            mockData[key] = value;
        });
        mockPost = vi.fn();
        mockReset = vi.fn();

        InertiaReact.useForm.mockReturnValue({
            data: mockData,
            setData: mockSetData,
            post: mockPost,
            processing: false,
            errors: {},
            reset: mockReset,
        });
    });

    it('renders the login form correctly', () => {
        render(
            <ThemeProvider>
                <Login />
            </ThemeProvider>
        );

        expect(screen.getByLabelText('Email')).toBeInTheDocument();
        expect(screen.getByLabelText('Password')).toBeInTheDocument();
        expect(screen.getByLabelText('Remember me')).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Log in' })).toBeInTheDocument();
        expect(screen.getByText('This area is strictly restricted to Vast Pool administrative users.')).toBeInTheDocument();
    });

    it('displays status message if provided', () => {
        render(
            <ThemeProvider>
                <Login status="Password reset successful." />
            </ThemeProvider>
        );
        expect(screen.getByText('Password reset successful.')).toBeInTheDocument();
    });

    it('updates email on input', () => {
        render(
            <ThemeProvider>
                <Login />
            </ThemeProvider>
        );
        const emailInput = screen.getByLabelText('Email');

        fireEvent.change(emailInput, { target: { value: 'admin@vast.farm' } });
        expect(mockSetData).toHaveBeenCalledWith('email', 'admin@vast.farm');
    });

    it('updates password on input', () => {
        render(
            <ThemeProvider>
                <Login />
            </ThemeProvider>
        );
        const passwordInput = screen.getByLabelText('Password');

        fireEvent.change(passwordInput, { target: { value: 'password123' } });
        expect(mockSetData).toHaveBeenCalledWith('password', 'password123');
    });

    it('updates remember checkbox on click', () => {
        render(
            <ThemeProvider>
                <Login />
            </ThemeProvider>
        );
        const rememberCheckbox = screen.getByLabelText('Remember me');

        fireEvent.click(rememberCheckbox);
        expect(mockSetData).toHaveBeenCalledWith('remember', true);
    });

    it('submits the form to admin.login route', () => {
        render(
            <ThemeProvider>
                <Login />
            </ThemeProvider>
        );
        const submitButton = screen.getByRole('button', { name: 'Log in' });

        fireEvent.click(submitButton);
        expect(mockPost).toHaveBeenCalledWith('/admin/login');
    });

    it('disables the submit button while processing', () => {
        InertiaReact.useForm.mockReturnValue({
            data: mockData,
            setData: mockSetData,
            post: mockPost,
            processing: true,
            errors: {},
            reset: mockReset,
        });

        render(
            <ThemeProvider>
                <Login />
            </ThemeProvider>
        );
        expect(screen.getByRole('button', { name: 'Log in' })).toBeDisabled();
    });

    it('displays validation errors', () => {
        InertiaReact.useForm.mockReturnValue({
            data: mockData,
            setData: mockSetData,
            post: mockPost,
            processing: false,
            errors: {
                email: 'Invalid email address.',
                password: 'Password is incorrect.'
            },
            reset: mockReset,
        });

        render(
            <ThemeProvider>
                <Login />
            </ThemeProvider>
        );
        expect(screen.getByText('Invalid email address.')).toBeInTheDocument();
        expect(screen.getByText('Password is incorrect.')).toBeInTheDocument();
    });

    it('clears the password field on unmount', () => {
        const { unmount } = render(
            <ThemeProvider>
                <Login />
            </ThemeProvider>
        );
        unmount();

        // This tests the useEffect cleanup behavior
        expect(mockReset).toHaveBeenCalledWith('password');
    });
});
