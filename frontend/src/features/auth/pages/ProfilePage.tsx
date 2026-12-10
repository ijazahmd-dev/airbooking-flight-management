import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import { UserCircle2 } from "lucide-react";
import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";

import { ApprovalStatusBadge, RoleBadge } from "@/components/shared/StatusBadge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { useAuth } from "@/features/auth/context/AuthContext";
import { parseApiError } from "@/utils/apiError";

const profileSchema = z.object({
  first_name: z.string().trim().min(1, "First name cannot be empty."),
  last_name: z.string().trim().min(1, "Last name cannot be empty."),
});

type ProfileFormValues = z.infer<typeof profileSchema>;

export function ProfilePage() {
  const { user, updateMe } = useAuth();

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isDirty },
  } = useForm<ProfileFormValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      first_name: user?.first_name ?? "",
      last_name: user?.last_name ?? "",
    },
  });

  useEffect(() => {
    if (user) {
      reset({ first_name: user.first_name, last_name: user.last_name });
    }
  }, [user, reset]);

  const mutation = useMutation({
    mutationFn: updateMe,
    onSuccess: (updated) => {
      reset({ first_name: updated.first_name, last_name: updated.last_name });
      toast.success("Profile updated successfully.");
    },
    onError: (err) => {
      const parsed = parseApiError(err, "Failed to update profile.");
      toast.error(parsed.message);
    },
  });

  if (!user) return null;

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <Card className="p-6 sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-6">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-sky-50 text-sky-600">
              <UserCircle2 className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-slate-900">
                {user.first_name} {user.last_name}
              </h1>
              <p className="text-sm text-slate-600">{user.email}</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <RoleBadge role={user.role} />
            <ApprovalStatusBadge status={user.approval_status} />
          </div>
        </div>

        <dl className="mt-6 grid gap-4 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-xs font-medium uppercase tracking-wider text-slate-500">
              User ID
            </dt>
            <dd className="mt-1 font-mono text-xs text-slate-700">{user.id}</dd>
          </div>
          <div>
            <dt className="text-xs font-medium uppercase tracking-wider text-slate-500">
              Member Since
            </dt>
            <dd className="mt-1 text-slate-800">
              {new Date(user.date_joined).toLocaleDateString()}
            </dd>
          </div>
        </dl>
      </Card>

      <Card className="p-6 sm:p-8">
        <h2 className="text-base font-semibold text-slate-900">
          Update Profile Details
        </h2>
        <p className="mt-1 text-xs text-slate-500">
          Account role and approval status are managed by administrators.
        </p>

        <form
          onSubmit={handleSubmit((values) => mutation.mutate(values))}
          className="mt-5 space-y-4"
          noValidate
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="First name"
              error={errors.first_name?.message}
              {...register("first_name")}
            />
            <Input
              label="Last name"
              error={errors.last_name?.message}
              {...register("last_name")}
            />
          </div>

          <div className="flex justify-end">
            <Button
              type="submit"
              isLoading={mutation.isPending}
              disabled={!isDirty}
            >
              Save Changes
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
}

