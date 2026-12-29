using System.Drawing;
using System.Windows.Forms;
using Parity.Capture.Ui;

namespace Parity.Hosted.Tests;

/// <summary>
/// The key presses as the capture runner performs them, with real keyboard input on real trees, edit boxes and dialogs.
/// These tests show windows and press keys, so they need the desktop to themselves.
/// </summary>
public sealed class KeyInputTests
{
    private static readonly WindowGeometry Geometry = new();

    [Fact]
    public void Delete_in_a_tree_raises_one_KeyDown_and_removes_the_node()
    {
        List<Keys> downs = [];
        using FormHost host = new(form =>
        {
            TreeView tree = Tree(form);
            tree.KeyDown += (_, pressed) =>
            {
                downs.Add(pressed.KeyCode);
                if (pressed.KeyCode is Keys.Delete)
                {
                    tree.SelectedNode?.Remove();
                }
            };
        });
        Ready(host);
        Select(host, 1);

        Actions().PressKey(host.Context, "treRows", "Delete");

        Thread.Sleep(500);
        Assert.Equal([Keys.Delete], host.Read(_ => downs.ToList()));
        Assert.Equal(["First", "Third"], host.Read<TreeView, List<string>>("treRows", tree => [.. tree.Nodes.Cast<TreeNode>().Select(node => node.Text)]));
    }

    [Fact]
    public void Space_checks_a_node_and_a_check_cancelled_without_a_dialog_changes_nothing()
    {
        using FormHost host = new(form =>
        {
            TreeView tree = Tree(form);
            tree.CheckBoxes = true;
            tree.BeforeCheck += (_, e) => e.Cancel = e.Node?.Text == "Third";
        });
        Ready(host);
        Select(host, 0);
        KeyActions actions = Actions();

        actions.PressKey(host.Context, "treRows", "Space");

        Assert.True(host.Read<TreeView, bool>("treRows", tree => tree.Nodes[0].Checked));
        Select(host, 2);
        ActionFailedException error = Assert.Throws<ActionFailedException>(() => actions.PressKey(host.Context, "treRows", "Space"));
        Assert.Equal(ActionFailureKind.NoChange, error.Kind);
        Assert.False(host.Read<TreeView, bool>("treRows", tree => tree.Nodes[2].Checked));
    }

    [Fact]
    public void Up_and_Down_in_an_edit_box_move_in_the_list_beside_it()
    {
        List<Keys> ups = [];
        using FormHost host = new(form =>
        {
            TextBox search = new() { Name = "txtSearch", Location = new Point(20, 20), Size = new Size(180, 24) };
            ListBox list = new() { Name = "lstRows", Location = new Point(20, 60), Size = new Size(180, 100) };
            list.Items.AddRange(["First", "Second", "Third"]);
            search.KeyDown += (_, pressed) =>
            {
                if (pressed.KeyCode is Keys.Down)
                {
                    list.SelectedIndex++;
                }
                else if (pressed.KeyCode is Keys.Up)
                {
                    list.SelectedIndex--;
                }
            };
            search.KeyUp += (_, e) => ups.Add(e.KeyCode);
            form.Controls.AddRange(search, list);
        });
        Ready(host);
        KeyActions actions = Actions();

        actions.PressKey(host.Context, "txtSearch", "Down");
        actions.PressKey(host.Context, "txtSearch", "Down");
        actions.PressKey(host.Context, "txtSearch", "Up");

        Thread.Sleep(500);
        Assert.Equal(0, host.Read<ListBox, int>("lstRows", list => list.SelectedIndex));
        Assert.Equal([Keys.Down, Keys.Down, Keys.Up], host.Read(_ => ups.ToList()));
    }

    [Fact]
    public void Escape_closes_a_dialog()
    {
        using FormHost host = new(_ => { });
        Ready(host);
        host.Post(form =>
        {
            using Form dialog = Dialog("Notes");
            TextBox notes = new() { Name = "txtNotes", Multiline = true, Dock = DockStyle.Fill };
            notes.KeyDown += (_, pressed) =>
            {
                if (pressed.KeyCode is Keys.Escape)
                {
                    dialog.DialogResult = DialogResult.OK;
                }
            };
            dialog.Controls.Add(notes);
            dialog.ShowDialog(form);
        });
        host.WaitForDialog();
        Geometry.WaitForStableBounds(host.CurrentWindow, TimeSpan.FromMilliseconds(500));

        Actions().PressKey(host.Context, "txtNotes", "Escape");

        Assert.Equal(host.Handle, host.CurrentWindow());
    }

    [Fact]
    public void A_handler_that_opens_a_dialog_on_Delete_does_not_block_the_action()
    {
        using FormHost host = new(form =>
        {
            TreeView tree = Tree(form);
            tree.KeyDown += (_, pressed) =>
            {
                if (pressed.KeyCode is Keys.Delete)
                {
                    using Form confirm = Dialog("Confirm");
                    confirm.ShowDialog(form);
                }
            };
        });
        Ready(host);
        Select(host, 1);

        // The handler returns only once the dialog closes, which the end of the test does.
        Actions().PressKey(host.Context, "treRows", "Delete");

        Assert.NotEqual(host.Handle, host.WaitForDialog());
    }

    private static KeyActions Actions() => new(
        new Win32KeyWindows(new ControlFinder(), new WindowActivator(), new WindowCapturer(Geometry)),
        new Win32Keyboard(new KeyboardInput()),
        new UiaControlAccess(new ControlFinder(), new KeyboardInput()),
        TimeProvider.System);

    private static void Ready(FormHost host)
    {
        host.Activate();
        Geometry.WaitForStableBounds(() => host.Handle, TimeSpan.FromMilliseconds(500));
    }

    /// <summary>A tree of three nodes on the form.</summary>
    private static TreeView Tree(Form form)
    {
        TreeView tree = new() { Name = "treRows", Location = new Point(20, 20), Size = new Size(180, 120), HideSelection = false };
        tree.Nodes.AddRange([new TreeNode("First"), new TreeNode("Second"), new TreeNode("Third")]);
        form.Controls.Add(tree);
        return tree;
    }

    private static void Select(FormHost host, int node) =>
        host.Read<TreeView, TreeNode>("treRows", tree => tree.SelectedNode = tree.Nodes[node]);

    private static Form Dialog(string title) => new()
    {
        Text = title,
        ClientSize = new Size(240, 120),
        StartPosition = FormStartPosition.CenterParent,
        ShowInTaskbar = false,
    };
}
