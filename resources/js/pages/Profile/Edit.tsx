import { useState } from 'react';
import { useForm, usePage } from '@inertiajs/react';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { Dialog } from '@astryxdesign/core/Dialog';
import { Heading } from '@astryxdesign/core/Heading';
import { HStack, VStack } from '@astryxdesign/core/Stack';
import { Text } from '@astryxdesign/core/Text';
import { TextInput } from '@astryxdesign/core/TextInput';
import AppLayout from '../../layouts/AppLayout';
import type { SharedProps } from '../../types';

type Props = {
    user: { name: string; email: string };
};

function SavedNote({ show }: { show: boolean }) {
    if (!show) {
        return null;
    }

    return (
        <Text type="body" color="accent">
            Saved.
        </Text>
    );
}

export default function Edit({ user }: Props) {
    const { props } = usePage<SharedProps>();
    const status = props.status;

    const profileForm = useForm({ name: user.name, email: user.email });
    const passwordForm = useForm({ current_password: '', password: '', password_confirmation: '' });
    const deleteForm = useForm({ password: '' });
    const [deleteOpen, setDeleteOpen] = useState(false);

    return (
        <AppLayout title="Profile">
            <VStack gap={6} className="mx-auto w-full max-w-3xl">
                <Card padding={6}>
                    <VStack gap={4}>
                        <VStack gap={1}>
                            <Heading level={3}>Profile Information</Heading>
                            <Text type="body" color="secondary" display="block">
                                Update your account's profile information and email address.
                            </Text>
                        </VStack>
                        <form
                            onSubmit={(e) => {
                                e.preventDefault();
                                profileForm.patch('/profile');
                            }}
                        >
                            <VStack gap={4}>
                                <TextInput
                                    label="Name"
                                    value={profileForm.data.name}
                                    onChange={(value) => profileForm.setData('name', value)}
                                    autoComplete="name"
                                    hasAutoFocus
                                    status={
                                        profileForm.errors.name
                                            ? { type: 'error', message: profileForm.errors.name }
                                            : undefined
                                    }
                                />
                                <TextInput
                                    label="Email"
                                    type="email"
                                    value={profileForm.data.email}
                                    onChange={(value) => profileForm.setData('email', value)}
                                    autoComplete="username"
                                    status={
                                        profileForm.errors.email
                                            ? { type: 'error', message: profileForm.errors.email }
                                            : undefined
                                    }
                                />
                                <HStack gap={3} vAlign="center">
                                    <Button
                                        label="Save"
                                        type="submit"
                                        variant="primary"
                                        isLoading={profileForm.processing}
                                    />
                                    <SavedNote show={status === 'profile-updated'} />
                                </HStack>
                            </VStack>
                        </form>
                    </VStack>
                </Card>

                <Card padding={6}>
                    <VStack gap={4}>
                        <VStack gap={1}>
                            <Heading level={3}>Update Password</Heading>
                            <Text type="body" color="secondary" display="block">
                                Ensure your account is using a long, random password to stay secure.
                            </Text>
                        </VStack>
                        <form
                            onSubmit={(e) => {
                                e.preventDefault();
                                passwordForm.put('/password', {
                                    onSuccess: () => passwordForm.reset(),
                                });
                            }}
                        >
                            <VStack gap={4}>
                                <TextInput
                                    label="Current Password"
                                    type="password"
                                    value={passwordForm.data.current_password}
                                    onChange={(value) => passwordForm.setData('current_password', value)}
                                    autoComplete="current-password"
                                    status={
                                        passwordForm.errors.current_password
                                            ? { type: 'error', message: passwordForm.errors.current_password }
                                            : undefined
                                    }
                                />
                                <TextInput
                                    label="New Password"
                                    type="password"
                                    value={passwordForm.data.password}
                                    onChange={(value) => passwordForm.setData('password', value)}
                                    autoComplete="new-password"
                                    status={
                                        passwordForm.errors.password
                                            ? { type: 'error', message: passwordForm.errors.password }
                                            : undefined
                                    }
                                />
                                <TextInput
                                    label="Confirm Password"
                                    type="password"
                                    value={passwordForm.data.password_confirmation}
                                    onChange={(value) => passwordForm.setData('password_confirmation', value)}
                                    autoComplete="new-password"
                                    status={
                                        passwordForm.errors.password_confirmation
                                            ? {
                                                  type: 'error',
                                                  message: passwordForm.errors.password_confirmation,
                                              }
                                            : undefined
                                    }
                                />
                                <HStack gap={3} vAlign="center">
                                    <Button
                                        label="Save"
                                        type="submit"
                                        variant="primary"
                                        isLoading={passwordForm.processing}
                                    />
                                    <SavedNote show={status === 'password-updated'} />
                                </HStack>
                            </VStack>
                        </form>
                    </VStack>
                </Card>

                <Card padding={6}>
                    <VStack gap={4}>
                        <VStack gap={1}>
                            <Heading level={3}>Delete Account</Heading>
                            <Text type="body" color="secondary" display="block">
                                Once your account is deleted, all of its resources and data will be permanently deleted.
                                Before deleting your account, please download any data or information that you wish to
                                retain.
                            </Text>
                        </VStack>
                        <HStack>
                            <Button label="Delete Account" variant="destructive" onClick={() => setDeleteOpen(true)} />
                        </HStack>
                    </VStack>
                </Card>
            </VStack>

            <Dialog isOpen={deleteOpen} onOpenChange={setDeleteOpen} purpose="form">
                <form
                    onSubmit={(e) => {
                        e.preventDefault();
                        deleteForm.delete('/profile');
                    }}
                >
                    <VStack gap={4}>
                        <VStack gap={2}>
                            <Heading level={3}>Are you sure you want to delete your account?</Heading>
                            <Text type="body" color="secondary" display="block">
                                Once your account is deleted, all of its resources and data will be permanently deleted.
                                Please enter your password to confirm you would like to permanently delete your account.
                            </Text>
                        </VStack>
                        <TextInput
                            label="Password"
                            type="password"
                            value={deleteForm.data.password}
                            onChange={(value) => deleteForm.setData('password', value)}
                            placeholder="Password"
                            isLabelHidden
                            status={
                                deleteForm.errors.password
                                    ? { type: 'error', message: deleteForm.errors.password }
                                    : undefined
                            }
                        />
                        <HStack gap={3} hAlign="end">
                            <Button label="Cancel" variant="secondary" onClick={() => setDeleteOpen(false)} />
                            <Button
                                label="Delete Account"
                                type="submit"
                                variant="destructive"
                                isLoading={deleteForm.processing}
                            />
                        </HStack>
                    </VStack>
                </form>
            </Dialog>
        </AppLayout>
    );
}
