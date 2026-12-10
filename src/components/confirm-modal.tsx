import { useMemo } from 'react';
import { Modal, StyleSheet, Text } from 'react-native';

import { DangerButton, LoginButton } from '@/components/login-button';
import { ModalView } from '@/components/modal-view';
import { WhiteBox } from '@/components/white-box';
import { useTheme } from '@/hooks/use-theme';

export type props = {
  visibleBoolean: boolean,
  closeFunction: () => void,
  label: string,
  danger?: boolean
  yesLabel?: string,
  noLabel?: string,
  confirmFunction?: () => void | Promise<void>,
  isConfirming?: boolean,
  error?: string | null
};

export function ConfirmModal({visibleBoolean, closeFunction, label, danger, yesLabel, noLabel, confirmFunction, isConfirming = false, error}: props) {
    const Colors = useTheme();
    const styles = useMemo(() => createStyles(Colors), [Colors]);
    return (
        <Modal
            visible={visibleBoolean}
            transparent
            animationType="fade"
            onRequestClose={() => { if (!isConfirming) closeFunction(); }}
        >
            <ModalView accessibilityViewIsModal style={styles.confirmModal}>
                <WhiteBox style={styles.labelBox}>
                    <Text style={styles.label}>
                        {label}
                    </Text>
                </WhiteBox>
                {error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}

                {danger ? (
                    <>
                        <DangerButton
                            text={(yesLabel != null) ? yesLabel : "Yes"}
                            disabled={isConfirming}
                            onPress={confirmFunction}
                        />
                        <LoginButton
                            text={(noLabel != null) ? noLabel : "No"}
                            type="primary"
                            disabled={isConfirming}
                            onPress={closeFunction}
                        />
                    </>
                )
                : (
                    <>
                        <LoginButton
                            text={(yesLabel != null) ? yesLabel : "Yes"}
                            type="primary"
                            disabled={isConfirming}
                            onPress={confirmFunction}
                        />
                        <LoginButton
                            text={(noLabel != null) ? noLabel : "No"}
                            type="secondary"
                            disabled={isConfirming}
                            onPress={closeFunction}
                        />
                    </>
                )
                }
            </ModalView>
        </Modal>
    )
}

const createStyles = (Colors: ReturnType<typeof useTheme>) => StyleSheet.create({
    confirmModal: {
        gap: 18
    },
    labelBox: {
        padding: 11,
        minHeight: 75,
        justifyContent: 'center'
    },
    label: {
        fontSize: 16,
        textAlign: 'center'
    },
    error: {
        color: Colors.button.danger.color,
        backgroundColor: Colors.box.background,
        padding: 10,
        textAlign: 'center'
    }
})
