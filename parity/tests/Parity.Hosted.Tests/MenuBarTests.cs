using System.Drawing;
using System.Windows.Forms;
using Parity.Capture.Ui;

namespace Parity.Hosted.Tests;

/// <summary>
/// Menu bar menus and submenus as the capture runner opens and invokes them, on a real menu strip of a main window into
/// which an MDI child's hidden strip is merged, and on real context menus. These tests show windows and send keys, so they
/// need the interactive desktop to themselves.
/// </summary>
public sealed class MenuBarTests
{
    [Fact]
    public void OpenMenu_shows_a_merged_drop_down_of_the_strip_and_leaves_the_window_as_it_was()
    {
        MainWindow window = new();
        using FormHost host = new(window.Build);
        host.Activate();
        Assert.Equal(["&File", "&Tools", "&Special"], host.Read(_ => window.Strip.Items.Cast<ToolStripItem>().Select(item => item.Text).ToList()));
        host.Read<TextBox, bool>("txtName", box => box.Focus());

        IReadOnlyList<ShownMenu> shown = host.Actions.OpenMenu(host.Context, "menuStrip", "Special");

        ShownMenu menu = Assert.Single(shown);
        Assert.Equal(["Re-apply Improvements", "Cloning Machine", "Convert to Cyberzombie"], menu.Items.Select(item => item.Name));
        Assert.False(menu.Bounds.IsEmpty);
        DisposePictures(shown);
        Assert.Equal(1, host.Read(_ => window.Opened));
        Assert.Equal(0, host.Read(_ => window.Clicks));
        Assert.False(host.Read(_ => window.Special.DropDown.Visible));
        Assert.False(host.Read(_ => window.Strip.Items.Cast<ToolStripItem>().Any(item => item.Selected)));
        Assert.True(host.Read<TextBox, bool>("txtName", box => box.Focused));
    }

    [Fact]
    public void OpenMenu_shows_the_items_of_both_forms_under_a_text_they_share()
    {
        MainWindow window = new();
        using FormHost host = new(window.Build);
        host.Activate();

        IReadOnlyList<ShownMenu> shown = host.Actions.OpenMenu(host.Context, "menuStrip", "File");

        Assert.Equal(["Exit", "Save"], Assert.Single(shown).Items.Select(item => item.Name));
        DisposePictures(shown);
    }

    [Fact]
    public void InvokeMenu_clicks_the_item_once_and_leaves_no_menu()
    {
        MainWindow window = new();
        using FormHost host = new(window.Build);
        host.Activate();

        host.Actions.InvokeMenu(host.Context, "menuStrip", "Special > Re-apply Improvements");

        Assert.Equal(1, host.Read(_ => window.Clicks));
        Assert.False(host.Read(_ => window.Special.DropDown.Visible));
        Assert.False(host.Read(_ => window.Strip.Items.Cast<ToolStripItem>().Any(item => item.Selected)));
    }

    [Fact]
    public void InvokeMenu_clicks_an_item_that_opens_a_modal_dialog_once_and_leaves_the_dialog_open()
    {
        MainWindow window = new();
        using FormHost host = new(window.Build);
        host.Activate();

        host.Actions.InvokeMenu(host.Context, "menuStrip", "Special > Cloning Machine");

        IntPtr dialog = host.CurrentWindow();
        Assert.NotEqual(host.Handle, dialog);
        Assert.Equal(1, host.Read(_ => window.DialogClicks));
        // UI Automation in this process does not reach a dialog that its own invoke opened, so the dialog is closed directly.
        Parity.Capture.Interop.NativeMethods.SendMessage(dialog, 0x0010, IntPtr.Zero, IntPtr.Zero);
        host.WaitUntilActive(host.Handle);
    }

    [Fact]
    public void A_disabled_item_is_not_invoked_and_the_menu_it_is_in_is_closed()
    {
        MainWindow window = new();
        using FormHost host = new(window.Build);
        host.Activate();

        Assert.Equal(
            ActionFailureKind.NotFound,
            FormHost.KindOf(() => host.Actions.InvokeMenu(host.Context, "menuStrip", "Special > Convert to Cyberzombie")));

        Assert.Equal(0, host.Read(_ => window.Clicks));
        Assert.False(host.Read(_ => window.Special.DropDown.Visible));
    }

    [Fact]
    public void A_submenu_of_a_context_menu_is_shown_with_the_menu_it_hangs_from()
    {
        ContextMenuStrip? gear = null;
        int invoked = 0;
        using FormHost host = new(form => gear = AddGearTree(form, () => invoked++));
        host.Activate();

        IReadOnlyList<ShownMenu> shown = host.Actions.OpenMenu(host.Context, "treGear", "Add Accessory");

        Assert.Equal(2, shown.Count);
        Assert.Equal(["Add Accessory", "Sell Item"], shown[0].Items.Select(item => item.Name));
        Assert.Equal(["Wireless", "Sensor"], shown[1].Items.Select(item => item.Name));
        Assert.NotEqual(shown[0].Bounds, shown[1].Bounds);
        DisposePictures(shown);
        Assert.False(host.Read(_ => gear!.Visible));
        Assert.Equal(0, host.Read(_ => invoked));
    }

    [Fact]
    public void InvokeMenu_does_not_press_an_item_that_has_a_drop_down()
    {
        ContextMenuStrip? gear = null;
        int opened = 0;
        using FormHost host = new(form =>
        {
            gear = AddGearTree(form, () => { });
            ((ToolStripMenuItem)gear.Items[0]).DropDownOpening += (_, _) => opened++;
        });
        host.Activate();

        Assert.Equal(ActionFailureKind.WrongType, FormHost.KindOf(() => host.Actions.InvokeMenu(host.Context, "treGear", "Add Accessory")));

        Assert.False(host.Read(_ => gear!.Visible));
        Assert.Equal(0, host.Read(_ => opened));
    }

    [Fact]
    public void InvokeMenu_fails_when_the_item_opens_a_window_that_takes_no_input_from_the_app()
    {
        ContextMenuStrip? gear = null;
        using FormHost host = new(form => gear = AddGearTree(form, () => new Form { Text = "Dice Roller", ShowInTaskbar = false }.Show()));
        host.Activate();

        Assert.Equal(ActionFailureKind.Other, FormHost.KindOf(() => host.Actions.InvokeMenu(host.Context, "treGear", "Sell Item")));

        Assert.False(host.Read(_ => gear!.Visible));
    }

    [Fact]
    public void Closing_a_submenu_presses_no_Escape_that_reaches_the_dialog_it_was_opened_in()
    {
        ContextMenuStrip? gear = null;
        using FormHost host = new(_ => { });
        host.Activate();
        host.Post(form =>
        {
            using Form dialog = new() { Text = "Select Gear", StartPosition = FormStartPosition.CenterParent, ClientSize = new Size(320, 240) };
            gear = AddGearTree(dialog, () => { });
            Button cancel = new() { Name = "cmdCancel", Text = "Cancel", Location = new Point(10, 160), DialogResult = DialogResult.Cancel };
            dialog.Controls.Add(cancel);
            dialog.CancelButton = cancel;
            dialog.ShowDialog(form);
        });
        IntPtr dialog = host.WaitForDialog();

        IReadOnlyList<ShownMenu> shown = host.Actions.OpenMenu(host.Context, "treGear", "Add Accessory");

        Assert.Equal(2, shown.Count);
        DisposePictures(shown);
        Assert.False(host.Read(_ => gear!.Visible));
        Assert.Equal(dialog, host.CurrentWindow());
        Parity.Capture.Interop.NativeMethods.SendMessage(dialog, 0x0010, IntPtr.Zero, IntPtr.Zero);
        host.WaitUntilActive(host.Handle);
    }

    private static void DisposePictures(IReadOnlyList<ShownMenu> shown)
    {
        foreach (ShownMenu menu in shown)
        {
            menu.Picture.Dispose();
        }
    }

    /// <summary>A tree with a selected node whose context menu has a submenu.</summary>
    private static ContextMenuStrip AddGearTree(Form form, Action click)
    {
        ContextMenuStrip menu = new() { Name = "cmsGear" };
        ToolStripMenuItem accessory = new("&Add Accessory") { Name = "tsAddAccessory" };
        accessory.DropDownItems.Add(new ToolStripMenuItem("Wireless", null, (_, _) => click()) { Name = "tsWireless" });
        accessory.DropDownItems.Add(new ToolStripMenuItem("Sensor", null, (_, _) => click()) { Name = "tsSensor" });
        menu.Items.Add(accessory);
        menu.Items.Add(new ToolStripMenuItem("&Sell Item", null, (_, _) => click()) { Name = "tsSell" });
        TreeView tree = new() { Name = "treGear", Location = new Point(10, 10), Size = new Size(200, 120), HideSelection = false };
        TreeNode node = tree.Nodes.Add("Commlink");
        node.ContextMenuStrip = menu;
        tree.SelectedNode = node;
        form.Controls.Add(tree);
        return menu;
    }

    /// <summary>
    /// A main window with a menu strip and an MDI child whose own strip is hidden and merged into it: the child adds its
    /// items to the main window's File menu and a menu of its own.
    /// </summary>
    private sealed class MainWindow
    {
        public MenuStrip Strip { get; } = new() { Name = "menuStrip" };

        public ToolStripMenuItem Special { get; } = new("&Special") { Name = "mnuCreateSpecial" };

        public int Opened { get; private set; }

        public int Clicks { get; private set; }

        public int DialogClicks { get; private set; }

        public void Build(Form form)
        {
            form.IsMdiContainer = true;

            ToolStripMenuItem file = new("&File") { Name = "fileMenu" };
            file.DropDownItems.Add(new ToolStripMenuItem("E&xit") { Name = "exitToolStripMenuItem" });
            ToolStripMenuItem tools = new("&Tools") { Name = "toolsMenu" };
            tools.DropDownItems.Add(new ToolStripMenuItem("&Options") { Name = "optionsToolStripMenuItem" });
            Strip.Items.AddRange(new ToolStripItem[] { file, tools });
            form.Controls.Add(Strip);
            form.MainMenuStrip = Strip;

            ToolStripMenuItem childFile = new("&File") { Name = "mnuCreateFile", MergeAction = MergeAction.MatchOnly };
            childFile.DropDownItems.Add(new ToolStripMenuItem("&Save") { Name = "mnuFileSave" });
            Special.DropDownOpening += (_, _) => Opened++;
            Special.DropDownItems.Add(new ToolStripMenuItem("&Re-apply Improvements", null, (_, _) => Clicks++) { Name = "mnuSpecialReapplyImprovements" });
            // A hidden item between shown ones, as the app's Special menu has: the items after it are found all the same.
            Special.DropDownItems.Add(new ToolStripMenuItem("Add &Bioware Suite") { Name = "mnuSpecialAddBiowareSuite", Visible = false });
            Special.DropDownItems.Add(new ToolStripMenuItem("&Cloning Machine", null, (_, _) =>
            {
                DialogClicks++;
                using Form dialog = new() { Text = "Cloning Machine", StartPosition = FormStartPosition.CenterParent };
                dialog.ShowDialog(form);
            }) { Name = "mnuSpecialCloningMachine" });
            Special.DropDownItems.Add(new ToolStripMenuItem("Convert to Cyber&zombie", null, (_, _) => Clicks++)
            {
                Name = "mnuSpecialCyberzombie",
                Enabled = false,
            });

            MenuStrip childStrip = new() { Name = "mnuCreateMenu", Visible = false };
            childStrip.Items.AddRange(new ToolStripItem[] { childFile, Special });
            Form child = new()
            {
                Name = "frmCreate",
                Text = "New entry",
                StartPosition = FormStartPosition.Manual,
                Location = new Point(10, 10),
                ClientSize = new Size(400, 250),
            };
            child.Controls.Add(new TextBox { Name = "txtName", Location = new Point(10, 40), Width = 200 });
            child.Controls.Add(childStrip);
            child.MainMenuStrip = childStrip;
            form.Load += (_, _) =>
            {
                child.MdiParent = form;
                child.Show();
            };
        }
    }
}
