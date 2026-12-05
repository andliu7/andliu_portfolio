'use client';

// Ported from Blueberry: the Switch function in grignard-app-source/src/components/EntryGate.tsx
// (role="switch", aria-checked, the soft ledge press). Same behaviour, Stage tokens instead of
// Blueberry's system-window colours, and the label is visible text inside the button so the
// whole row is the 44px target. CSS: .switch in app/globals.css.
//
// It is a "controlled" component: it never stores whether it is on. The parent owns `on` and
// passes onChange; the switch only reports clicks. That keeps one source of truth.
//
// Used by: menu.tsx (the Motion, sound and mascot switches) and components/chat/chat-panel.tsx.
//
// Pattern: props. A component is a function that takes one object (its props) and returns
// markup. `{ on, onChange, ... }` unpacks that object in the parameter list, `disabled = false`
// gives a default, and the `: { ... }` after it is the object's type, like keyword arguments
// with type hints in Python. A prop named `children` (see pill-faces.tsx) is whatever the
// caller wrote between the component's opening and closing tags.

export function Switch({ on, onChange, label, disabled = false, describedBy }: {
  on: boolean;
  onChange: (next: boolean) => void;
  label: string;
  disabled?: boolean;
  /** The id of an element that explains the switch (for example why it is disabled). */
  describedBy?: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      disabled={disabled}
      aria-describedby={describedBy}
      className="switch press-soft"
      onClick={() => onChange(!on)}
    >
      <span className="switch-label">{label}</span>
      <span className="switch-track" aria-hidden="true"><span className="switch-knob" /></span>
    </button>
  );
}

// Unused as of 2026-12-04: nothing imports the default export (menu.tsx imports Switch by name).
export default Switch;
