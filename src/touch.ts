/** the visitor uses a finger (some phones wrongly say they can hover, so the coarse pointer counts too) */
export const TOUCH = window.matchMedia('(hover: none), (pointer: coarse)').matches
