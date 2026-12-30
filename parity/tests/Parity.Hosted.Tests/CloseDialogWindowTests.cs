using System.Windows.Forms;
using Parity.Capture.Ui;
using Parity.Cases;

namespace Parity.Hosted.Tests;

public sealed class CloseDialogWindowTests
{
    [Fact]
    public void A_modal_dialog_without_a_control_box_closes_with_the_result_cancel()
    {
        DialogResult? result = null;
        using FormHost host = new(_ => { });
        host.Post(form =>
        {
            using Form dialog = new() { Name = "frmHostedChoice", Text = "Choice", ControlBox = false };
            result = dialog.ShowDialog(form);
        });
        host.WaitForDialog();

        Closer().Close(host.Context, host.Handle);

        host.WaitUntilActive(host.Handle);
        Assert.Equal(DialogResult.Cancel, host.Read(_ => result));
    }

    [Fact]
    public void A_dialog_that_cancels_its_closing_fails_the_action()
    {
        bool leave = false;
        using FormHost host = new(_ => { });
        host.Post(form =>
        {
            using Form dialog = new() { Name = "frmHostedStaying", Text = "Staying" };
            dialog.FormClosing += (_, e) => e.Cancel = !leave;
            dialog.ShowDialog(form);
        });
        IntPtr dialogWindow = host.WaitForDialog();

        Assert.Equal(Parity.Capture.Ui.ActionFailureKind.NoChange, FormHost.KindOf(() => Closer().Close(host.Context, host.Handle)));

        Assert.Equal(dialogWindow, host.CurrentWindow());
        leave = true;
        Closer().Close(host.Context, host.Handle);
        host.WaitUntilActive(host.Handle);
    }

    [Fact]
    public void A_question_the_dialog_asks_while_closing_stays_open_to_be_answered()
    {
        using FormHost host = new(_ => { });
        host.Post(form =>
        {
            using Form dialog = new() { Name = "frmHostedAsking", Text = "Asking" };
            dialog.FormClosing += (_, e) =>
                e.Cancel = MessageBox.Show(dialog, "Discard the draft?", "Draft", MessageBoxButtons.YesNo) == DialogResult.No;
            dialog.ShowDialog(form);
        });
        IntPtr dialogWindow = host.WaitForDialog();

        Closer().Close(host.Context, host.Handle);

        IntPtr question = host.CurrentWindow();
        Assert.NotEqual(dialogWindow, question);
        Assert.NotEqual(host.Handle, question);
        Assert.Equal(Parity.Capture.Ui.ActionFailureKind.WrongType, FormHost.KindOf(() => Closer().Close(host.Context, host.Handle)));
        host.Actions.AnswerMessageBox(host.Context, MessageBoxButtonRole.Yes);
        host.WaitUntilActive(host.Handle);
    }

    private static DialogCloser Closer() => new(new Win32DialogWindows(), TimeProvider.System);
}
