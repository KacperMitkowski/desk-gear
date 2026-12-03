# components/form

- `FormNumberInput` keeps "cleared" in local state: on clearing it stores `undefined`, and `useController` then returns the form default, so with a default of 1 the field would show "1" again and typing 5 gave "15". Do not render the field value alone.
