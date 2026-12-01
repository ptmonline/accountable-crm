import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, useWatch } from "react-hook-form";
import { z } from "zod";
import {
  useCreateContact,
  useOrganizations,
  useUpdateContact,
} from "../api/hooks";
import type { Contact, ContactStatus } from "../api/types";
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

const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

export const contactSchema = z.object({
  name: z.string().trim().min(1, "Enter a name"),
  email: z
    .string()
    .trim()
    .refine((v) => v === "" || EMAIL.test(v), "Enter a valid email address"),
  phone: z.string(),
  job_title: z.string(),
  organization_id: z.string(),
  status: z.enum(["lead", "qualified", "customer"], {
    message: "Choose a status",
  }),
});
type Values = z.infer<typeof contactSchema>;
const FIELDS = [
  "name",
  "email",
  "phone",
  "job_title",
  "organization_id",
  "status",
] as const;

type ContactFormProps = {
  contact?: Contact;
  organizationId?: number;
  /** The status a new contact starts with. */
  status?: ContactStatus;
  onDone: (saved: Contact) => void;
  onCancel: () => void;
};

function defaultValues({
  contact,
  organizationId,
  status = "lead",
}: Pick<ContactFormProps, "contact" | "organizationId" | "status">): Values {
  return {
    name: contact?.name ?? "",
    email: contact?.email ?? "",
    phone: contact?.phone ?? "",
    job_title: contact?.job_title ?? "",
    organization_id: String(contact?.organization_id ?? organizationId ?? ""),
    status: contact?.status ?? status,
  };
}

function toContactInput(values: Values) {
  return {
    name: values.name.trim(),
    email: orNull(values.email),
    phone: orNull(values.phone),
    job_title: orNull(values.job_title),
    organization_id: values.organization_id
      ? Number(values.organization_id)
      : null,
    status: values.status,
  };
}

function useSaveContact(contact: Contact | undefined) {
  const create = useCreateContact();
  const update = useUpdateContact(contact?.id ?? 0);
  return (body: ReturnType<typeof toContactInput>) =>
    contact ? update.mutateAsync(body) : create.mutateAsync(body);
}

/** Decision 6: moving a contact takes them off deals at their old organization as main contact. */
function movesOrganization(
  contact: Contact | undefined,
  organizationValue: string,
): boolean {
  return (
    contact?.organization_id != null &&
    organizationValue !== String(contact.organization_id)
  );
}

function ContactFormInner({
  contact,
  organizationId,
  status,
  onDone,
  onCancel,
}: ContactFormProps) {
  const save = useSaveContact(contact);
  const { data: organizations = [] } = useOrganizations();
  const toast = useToast();

  const {
    register,
    handleSubmit,
    setError,
    setFocus,
    control,
    formState: { errors, isSubmitting },
  } = useForm<Values>({
    resolver: zodResolver(contactSchema),
    defaultValues: defaultValues({ contact, organizationId, status }),
  });
  const organizationValue = useWatch({ control, name: "organization_id" });
  useFocusWhenOpened(setFocus, "name");

  const onSubmit = async (values: Values) => {
    try {
      onDone(await save(toContactInput(values)));
    } catch (error) {
      if (!applyServerErrors(error, setError, FIELDS))
        toast("Couldn't save the contact. Try again.");
    }
  };

  return (
    <form
      className={formStyles.form}
      onSubmit={handleSubmit(onSubmit)}
      noValidate
    >
      <Field
        id="contact-name"
        label="Name"
        required
        error={errors.name?.message}
      >
        <input
          id="contact-name"
          className="input"
          {...register("name")}
          {...invalid("contact-name", errors.name?.message)}
        />
      </Field>
      <Field
        id="contact-status"
        label="Status"
        required
        error={errors.status?.message}
      >
        <select id="contact-status" className="input" {...register("status")}>
          <option value="lead">Lead</option>
          <option value="qualified">Qualified</option>
          <option value="customer">Customer</option>
        </select>
      </Field>
      <Field id="contact-job" label="Job title">
        <input id="contact-job" className="input" {...register("job_title")} />
      </Field>
      <Field
        id="contact-org"
        label="Organization"
        error={errors.organization_id?.message}
        hint={
          movesOrganization(contact, organizationValue)
            ? "They'll stop being the main contact on deals at other organizations."
            : undefined
        }
      >
        <select
          id="contact-org"
          className="input"
          {...register("organization_id")}
        >
          <option value="">No organization</option>
          {organizations.map((o) => (
            <option key={o.id} value={o.id}>
              {o.name}
            </option>
          ))}
        </select>
      </Field>
      <div className={formStyles.row}>
        <Field id="contact-email" label="Email" error={errors.email?.message}>
          <input
            id="contact-email"
            type="email"
            className="input"
            {...register("email")}
            {...invalid("contact-email", errors.email?.message)}
          />
        </Field>
        <Field id="contact-phone" label="Phone">
          <input
            id="contact-phone"
            type="tel"
            className="input"
            {...register("phone")}
          />
        </Field>
      </div>
      <FormButtons
        saving={isSubmitting}
        label={contact ? "Save changes" : "Add contact"}
        onCancel={onCancel}
      />
    </form>
  );
}

/** Waits for the lists the pickers need, so each select starts on its saved value. */
export function ContactForm(props: ContactFormProps) {
  const organizationsQuery = useOrganizations();
  if (!organizationsQuery.data) return <p className="muted">Loading…</p>;
  return <ContactFormInner {...props} />;
}
