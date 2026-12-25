import type { JSX } from '@solidjs/web'
import { Button } from 'brace-ui/button'
import { Field } from 'brace-ui/field'
import { Form } from 'brace-ui/form'
import type { FormErrors } from 'brace-ui/form'
import { createSignal } from 'solid-js'

interface ValidationResult<T> {
  success: boolean
  data?: T
  fieldErrors: Record<string, Array<string>>
}

const schema = {
  safeParse(formValues: Form.Values): ValidationResult<{ name: string; age: number }> {
    const fieldErrors: Record<string, Array<string>> = {}

    const rawName = typeof formValues.name === 'string' ? formValues.name : ''
    if (rawName.trim().length < 1) {
      fieldErrors.name = ['Name is required']
    }

    const rawAge = formValues.age
    const coercedAge =
      typeof rawAge === 'string' && rawAge.trim() === '' ? Number.NaN : Number(rawAge)
    if (Number.isNaN(coercedAge)) {
      fieldErrors.age = ['Age must be a number']
    } else if (coercedAge <= 0) {
      fieldErrors.age = ['Age must be a positive number']
    }

    if (Object.keys(fieldErrors).length > 0) {
      return { success: false, fieldErrors }
    }

    return {
      success: true,
      data: { name: rawName, age: coercedAge },
      fieldErrors: {},
    }
  },
}

async function submitForm(formValues: Form.Values): Promise<{ errors: FormErrors }> {
  const result = schema.safeParse(formValues)

  if (!result.success) {
    return {
      errors: result.fieldErrors,
    }
  }

  return {
    errors: {},
  }
}

export default function Page(): JSX.Element {
  const [errors, setErrors] = createSignal<FormErrors>({})

  async function handleFormSubmit(formValues: Form.Values) {
    const response = await submitForm(formValues)
    setErrors(response.errors)
  }

  return (
    <Form
      class="flex w-full max-w-64 flex-col gap-4"
      errors={errors()}
      onClearErrors={setErrors}
      onFormSubmit={(values) => {
        void handleFormSubmit(values)
      }}
    >
      <Field.Root name="name" class="flex flex-col items-start gap-1">
        <Field.Label class="text-sm font-bold text-neutral-950 dark:text-white">Name</Field.Label>
        <Field.Control
          placeholder="Enter name"
          class="h-8 w-full border border-neutral-950 bg-white dark:bg-neutral-950 px-2 text-sm any-pointer-coarse:text-base font-normal text-neutral-950 placeholder:text-neutral-500 focus:outline-2 focus:-outline-offset-1 focus:outline-neutral-950 dark:focus:outline-white dark:border-white dark:text-white dark:placeholder:text-neutral-400"
        />
        <Field.Error class="text-sm text-red-700 dark:text-red-400" />
      </Field.Root>
      <Field.Root name="age" class="flex flex-col items-start gap-1">
        <Field.Label class="text-sm font-bold text-neutral-950 dark:text-white">Age</Field.Label>
        <Field.Control
          placeholder="Enter age"
          class="h-8 w-full border border-neutral-950 bg-white dark:bg-neutral-950 px-2 text-sm any-pointer-coarse:text-base font-normal text-neutral-950 placeholder:text-neutral-500 focus:outline-2 focus:-outline-offset-1 focus:outline-neutral-950 dark:focus:outline-white dark:border-white dark:text-white dark:placeholder:text-neutral-400"
        />
        <Field.Error class="text-sm text-red-700 dark:text-red-400" />
      </Field.Root>
      <Button
        type="submit"
        class="flex h-8 items-center justify-center gap-2 rounded-none border border-neutral-950 bg-white px-3 text-sm leading-none whitespace-nowrap font-normal text-neutral-950 select-none hover:not-data-disabled:bg-neutral-100 active:not-data-disabled:bg-neutral-200 focus-visible:outline-2 focus-visible:-outline-offset-1 focus-visible:outline-neutral-950 dark:focus-visible:outline-white data-disabled:border-neutral-500 data-disabled:text-neutral-500 disabled:border-neutral-500 disabled:text-neutral-500 dark:border-white dark:bg-neutral-950 dark:text-white dark:hover:not-data-disabled:bg-neutral-800 dark:active:not-data-disabled:bg-neutral-700 dark:data-disabled:border-neutral-400 dark:data-disabled:text-neutral-400"
      >
        Submit
      </Button>
    </Form>
  )
}
