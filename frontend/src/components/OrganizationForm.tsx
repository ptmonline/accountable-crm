import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import {
  useCreateOrganization,
  useOrganizations,
  useUpdateOrganization,
} from "../api/hooks";
import type { Organization } from "../api/types";
import {
  Field,
  FormButtons,
  applyServerErrors,
  formStyles,
  invalid,
  orNull,
  useFocusWhenOpened,
} from "./Form";
import { useToast } from "./Toast";

const schema = z.object({
  name: z.string().trim().min(1, "Enter a name"),
  website: z.string(),
  industry: z.string(),
  notes: z.string(),
});
type Values = z.infer<typeof schema>;
const FIELDS = ["name", "website", "industry", "notes"] as const;

type OrganizationFormProps = {
  organization?: Organization;
  onDone: (saved: Organization) => void;
  onCancel: () => void;
};

function defaultValues(organization: Organization | undefined): Values {
  return {
    name: organization?.name ?? "",
    website: organization?.website ?? "",
    industry: organization?.industry ?? "",
    notes: organization?.notes ?? "",
  };
}

function toOrganizationInput(values: Values) {
  return {
    name: values.name.trim(),
    website: orNull(values.website),
    industry: orNull(values.industry),
    notes: orNull(values.notes),
  };
}

function useSaveOrganization(organization: Organization | undefined) {
  const create = useCreateOrganization();
  const update = useUpdateOrganization(organization?.id ?? 0);
  return (body: ReturnType<typeof toOrganizationInput>) =>
    organization ? update.mutateAsync(body) : create.mutateAsync(body);
}

/** The industries already in use, offered as the industry is typed. */
function IndustrySuggestions({ id }: { id: string }) {
  const { data: organizations = [] } = useOrganizations();
  const industries = [
    ...new Set(organizations.flatMap((o) => (o.industry ? [o.industry] : []))),
  ].sort();
  return (
    <datalist id={id}>
      {industries.map((i) => (
        <option key={i} value={i} />
      ))}
    </datalist>
  );
}

function OrganizationFormInner({
  organization,
  onDone,
  onCancel,
}: OrganizationFormProps) {
  const save = useSaveOrganization(organization);
  const toast = useToast();

  const {
    register,
    handleSubmit,
    setError,
    setFocus,
    formState: { errors, isSubmitting },
  } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: defaultValues(organization),
  });
  useFocusWhenOpened(setFocus, "name");

  const onSubmit = async (values: Values) => {
    try {
      onDone(await save(toOrganizationInput(values)));
    } catch (error) {
      if (!applyServerErrors(error, setError, FIELDS))
        toast("Couldn't save the organization. Try again.");
    }
  };

  return (
    <form
      className={formStyles.form}
      onSubmit={handleSubmit(onSubmit)}
      noValidate
    >
      <Field id="org-name" label="Name" required error={errors.name?.message}>
        <input
          id="org-name"
          className="input"
          {...register("name")}
          {...invalid("org-name", errors.name?.message)}
        />
      </Field>
      <Field id="org-website" label="Website" error={errors.website?.message}>
        <input
          id="org-website"
          className="input"
          placeholder="https://www.example.com"
          {...register("website")}
        />
      </Field>
      <Field
        id="org-industry"
        label="Industry"
        hint="Type a new one or pick one you've used before."
      >
        <input
          id="org-industry"
          className="input"
          list="industry-suggestions"
          autoComplete="off"
          {...register("industry")}
        />
        <IndustrySuggestions id="industry-suggestions" />
      </Field>
      <Field id="org-notes" label="Notes">
        <textarea
          id="org-notes"
          className="input"
          rows={4}
          {...register("notes")}
        />
      </Field>
      <FormButtons
        saving={isSubmitting}
        label={organization ? "Save changes" : "Add organization"}
        onCancel={onCancel}
      />
    </form>
  );
}

/** Waits for the lists the pickers need, so each select starts on its saved value. */
export function OrganizationForm(props: OrganizationFormProps) {
  const organizationsQuery = useOrganizations();
  if (!organizationsQuery.data) return <p className="muted">Loading…</p>;
  return <OrganizationFormInner {...props} />;
}
