import type { JSX } from '@solidjs/web'
import { Checkbox } from 'brace-ui/checkbox'
import { CheckboxGroup } from 'brace-ui/checkbox-group'
import { Show, createSignal, createUniqueId } from 'solid-js'

const USER_MANAGEMENT_ITEMS = [
  { value: 'create-user', label: 'Create User' },
  { value: 'edit-user', label: 'Edit User' },
  { value: 'delete-user', label: 'Delete User' },
  { value: 'assign-roles', label: 'Assign Roles' },
] as const

const mainPermissions = ['view-dashboard', 'manage-users', 'access-reports']
const userManagementPermissions = USER_MANAGEMENT_ITEMS.map((item) => item.value)

const checkboxClass =
  'flex size-4 shrink-0 items-center justify-center border rounded-none p-0 border-neutral-950 bg-white text-white dark:border-white dark:bg-neutral-950 dark:text-neutral-950 data-[checked]:bg-neutral-950 data-[checked]:text-white dark:data-[checked]:bg-white dark:data-[checked]:text-neutral-950 data-[indeterminate]:bg-neutral-950 data-[indeterminate]:text-white dark:data-[indeterminate]:bg-white dark:data-[indeterminate]:text-neutral-950 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-950 dark:focus-visible:outline-white'

export default function PermissionsForm() {
  const [mainValue, setMainValue] = createSignal<Array<string>>([])
  const [managementValue, setManagementValue] = createSignal<Array<string>>([])
  const permissionsId = createUniqueId()
  const manageUsersId = createUniqueId()

  return (
    <CheckboxGroup
      aria-labelledby={permissionsId}
      value={mainValue()}
      onValueChange={(value) => {
        if (value.includes('manage-users')) {
          setManagementValue(userManagementPermissions)
        } else if (managementValue().length === userManagementPermissions.length) {
          setManagementValue([])
        }
        setMainValue(value)
      }}
      allValues={mainPermissions}
      class="ml-4 flex flex-col items-start gap-1 text-neutral-950 dark:text-white"
    >
      <label
        id={permissionsId}
        class="-ml-4 flex items-center gap-2 text-sm font-normal text-neutral-950 dark:text-white"
      >
        <Checkbox.Root
          parent
          indeterminate={
            managementValue().length > 0 &&
            managementValue().length !== userManagementPermissions.length
          }
          class={checkboxClass}
        >
          <Checkbox.Indicator
            class="flex data-[unchecked]:hidden"
            render={(props, state) => (
              <span {...props}>
                <Show when={state.indeterminate} fallback={<CheckIcon />}>
                  <HorizontalRuleIcon />
                </Show>
              </span>
            )}
          />
        </Checkbox.Root>
        User Permissions
      </label>

      <label class="flex items-center gap-2 text-sm font-normal text-neutral-950 dark:text-white">
        <Checkbox.Root value="view-dashboard" class={checkboxClass}>
          <Checkbox.Indicator class="flex data-[unchecked]:hidden">
            <CheckIcon />
          </Checkbox.Indicator>
        </Checkbox.Root>
        View Dashboard
      </label>

      <label class="flex items-center gap-2 text-sm font-normal text-neutral-950 dark:text-white">
        <Checkbox.Root value="access-reports" class={checkboxClass}>
          <Checkbox.Indicator class="flex data-[unchecked]:hidden">
            <CheckIcon />
          </Checkbox.Indicator>
        </Checkbox.Root>
        Access Reports
      </label>

      <CheckboxGroup
        aria-labelledby={manageUsersId}
        value={managementValue()}
        onValueChange={(value) => {
          if (value.length === userManagementPermissions.length) {
            setMainValue((prev) => Array.from(new Set([...prev, 'manage-users'])))
          } else {
            setMainValue((prev) => prev.filter((v) => v !== 'manage-users'))
          }
          setManagementValue(value)
        }}
        allValues={userManagementPermissions}
        class="ml-4 flex flex-col items-start gap-1 text-neutral-950 dark:text-white"
      >
        <label
          id={manageUsersId}
          class="-ml-4 flex items-center gap-2 text-sm font-normal text-neutral-950 dark:text-white"
        >
          <Checkbox.Root parent class={checkboxClass}>
            <Checkbox.Indicator
              class="flex data-[unchecked]:hidden"
              render={(props, state) => (
                <span {...props}>
                  <Show when={state.indeterminate} fallback={<CheckIcon />}>
                    <HorizontalRuleIcon />
                  </Show>
                </span>
              )}
            />
          </Checkbox.Root>
          Manage Users
        </label>

        <label class="flex items-center gap-2 text-sm font-normal text-neutral-950 dark:text-white">
          <Checkbox.Root value="create-user" class={checkboxClass}>
            <Checkbox.Indicator class="flex data-[unchecked]:hidden">
              <CheckIcon />
            </Checkbox.Indicator>
          </Checkbox.Root>
          Create User
        </label>

        <label class="flex items-center gap-2 text-sm font-normal text-neutral-950 dark:text-white">
          <Checkbox.Root value="edit-user" class={checkboxClass}>
            <Checkbox.Indicator class="flex data-[unchecked]:hidden">
              <CheckIcon />
            </Checkbox.Indicator>
          </Checkbox.Root>
          Edit User
        </label>

        <label class="flex items-center gap-2 text-sm font-normal text-neutral-950 dark:text-white">
          <Checkbox.Root value="delete-user" class={checkboxClass}>
            <Checkbox.Indicator class="flex data-[unchecked]:hidden">
              <CheckIcon />
            </Checkbox.Indicator>
          </Checkbox.Root>
          Delete User
        </label>

        <label class="flex items-center gap-2 text-sm font-normal text-neutral-950 dark:text-white">
          <Checkbox.Root value="assign-roles" class={checkboxClass}>
            <Checkbox.Indicator class="flex data-[unchecked]:hidden">
              <CheckIcon />
            </Checkbox.Indicator>
          </Checkbox.Root>
          Assign Roles
        </label>
      </CheckboxGroup>
    </CheckboxGroup>
  )
}

function CheckIcon(props: JSX.SvgSVGAttributes<SVGSVGElement>) {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      class="block"
      {...props}
    >
      <path d="m2.5 8.5 4 4 7-9" />
    </svg>
  )
}

function HorizontalRuleIcon(props: JSX.SvgSVGAttributes<SVGSVGElement>) {
  return (
    <svg
      width="12"
      height="12"
      viewBox="0 0 24 24"
      fill="currentColor"
      stroke-width="1"
      class="block"
      {...props}
    >
      <line
        x1="3"
        y1="12"
        x2="21"
        y2="12"
        stroke="currentColor"
        vector-effect="non-scaling-stroke"
      />
    </svg>
  )
}
