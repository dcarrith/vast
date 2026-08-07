import { Transition } from '@headlessui/react';
import { Link } from '@inertiajs/react';
import { createContext, useContext, useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';

const DropDownContext = createContext();

const Dropdown = ({ children }) => {
    const [open, setOpen] = useState(false);

    const toggleOpen = () => {
        setOpen((previousState) => !previousState);
    };

    return (
        <DropDownContext.Provider value={{ open, setOpen, toggleOpen }}>
            <div className="relative">{children}</div>
        </DropDownContext.Provider>
    );
};

const Trigger = ({ children }) => {
    const { open, setOpen, toggleOpen } = useContext(DropDownContext);

    return (
        <>
            <div onClick={toggleOpen}>{children}</div>

            {open && createPortal(
                <div
                    className="fixed inset-0 z-[998]"
                    onClick={() => setOpen(false)}
                ></div>,
                document.body
            )}
        </>
    );
};

const Content = ({
    align = 'right',
    width = '48',
    contentClasses = 'py-1 bg-white',
    children,
}) => {
    const { open, setOpen } = useContext(DropDownContext);
    const triggerRef = useRef(null);
    const [position, setPosition] = useState({ top: 0, left: 0, right: 0 });

    useEffect(() => {
        if (open && triggerRef.current) {
            const parent = triggerRef.current.closest('.relative');
            if (parent) {
                const rect = parent.getBoundingClientRect();
                setPosition({
                    top: rect.bottom + 8,
                    left: rect.left,
                    right: window.innerWidth - rect.right,
                });
            }
        }
    }, [open]);

    let widthClasses = '';
    if (width === '48') {
        widthClasses = 'w-48';
    }

    const alignStyle = align === 'right'
        ? { right: `${position.right}px` }
        : { left: `${position.left}px` };

    return (
        <>
            <div ref={triggerRef} className="hidden" />
            {createPortal(
                <Transition
                    show={open}
                    enter="transition ease-out duration-200"
                    enterFrom="opacity-0 scale-95"
                    enterTo="opacity-100 scale-100"
                    leave="transition ease-in duration-75"
                    leaveFrom="opacity-100 scale-100"
                    leaveTo="opacity-0 scale-95"
                >
                    <div
                        className={`fixed z-[999] rounded-md shadow-lg ${widthClasses}`}
                        style={{ top: `${position.top}px`, ...alignStyle }}
                        onClick={() => setOpen(false)}
                    >
                        <div
                            className={
                                `rounded-md ring-1 ring-black ring-opacity-5 ` +
                                contentClasses
                            }
                        >
                            {children}
                        </div>
                    </div>
                </Transition>,
                document.body
            )}
        </>
    );
};

const DropdownLink = ({ className = '', children, ...props }) => {
    return (
        <Link
            {...props}
            className={
                'block w-full px-4 py-2 text-start text-sm leading-5 transition duration-150 ease-in-out focus:outline-none ' +
                className
            }
        >
            {children}
        </Link>
    );
};

Dropdown.Trigger = Trigger;
Dropdown.Content = Content;
Dropdown.Link = DropdownLink;

export default Dropdown;
