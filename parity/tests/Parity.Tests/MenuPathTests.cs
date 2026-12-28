using System.Drawing;
using Parity.Capture.Execution;
using Parity.Capture.Ui;
using Parity.Cases;
using Parity.Contracts.ParityCases;
using Parity.Contracts.UiTree;
using Parity.Tests.Fakes;

namespace Parity.Tests;

public sealed class MenuPathTests
{
    private const IntPtr Window = 1;

    private readonly FakeControlAccess _access = new();
    private readonly List<string> _calls = [];
    private IntPtr _active = Window;

    [Fact]
    public void A_path_needs_a_control_and_item_texts_that_can_name_an_item()
    {
        ParityAction opened = Assert.Single(Expand(CaseActionType.OpenMenu, "menuStrip", "Special"));
        ParityAction invoked = Assert.Single(Expand(CaseActionType.InvokeMenu, "cmdAddVehicle", "Gear > Add Gear"));

        Assert.Equal(new OpenMenuAction("menuStrip", "Special"), opened);
        Assert.Equal("openMenu:menuStrip=Special", opened.Describe());
        Assert.Equal(new InvokeMenuAction("cmdAddVehicle", "Gear > Add Gear"), invoked);
        Assert.Equal("invokeMenu:cmdAddVehicle=Gear > Add Gear", invoked.Describe());
        Assert.Contains("'openMenu' requires 'item'", Refusal(CaseActionType.OpenMenu, "menuStrip", null));
        Assert.Contains("'invokeMenu' requires 'control'", Refusal(CaseActionType.InvokeMenu, null, "Special > Gear"));
        Assert.Contains("none of them empty", Refusal(CaseActionType.OpenMenu, "menuStrip", "Special > "));
        Assert.Contains("takes no '='", Refusal(CaseActionType.InvokeMenu, "menuStrip", "Special > a=b"));
        Assert.Contains("takes no '='", Refusal(CaseActionType.InvokeMenu, "menu=Strip", "Special > Gear"));
    }

    [Fact]
    public void An_opened_path_is_pictured_outermost_first_and_closed_innermost_first_with_nothing_invoked()
    {
        ShownMenu outer = Menu("special", new Rectangle(105, 52, 4, 3), Color.Red);
        ShownMenu inner = Menu("gear", new Rectangle(110, 55, 4, 3), Color.Blue);
        FakeStrip strip = new() { Escaped = () => _calls.Add("escape:strip") };
        FakeMenu gear = new() { Shown = inner, Items = [Leaf("Add")], Record = step => _calls.Add($"{step}:gear") };
        FakeMenu special = new()
        {
            Shown = outer,
            Items = [DropDown("Gear", gear)],
            // Closing the drop-down of a strip's item leaves the focus on that item.
            Record = step =>
            {
                _calls.Add($"{step}:special");
                strip.HasFocusedItem = step == "close";
            },
        };
        Strip(strip, DropDown("Special", special));

        IReadOnlyList<ShownMenu> shown = Actions().OpenMenu(Context(), "menuStrip", "Special > Gear");

        Assert.Equal([outer, inner], shown);
        Assert.Equal(["open:Special", "open:Gear", "read:special", "read:gear", "close:gear", "close:special", "escape:strip"], _calls);
    }

    [Fact]
    public void A_path_of_a_context_menu_starts_at_that_menu_and_no_strip_item_is_left()
    {
        ShownMenu context = Menu("cmsVehicle", new Rectangle(105, 52, 4, 3), Color.Red);
        ShownMenu gear = Menu("gear", new Rectangle(110, 55, 4, 3), Color.Blue);
        _access.Menus["cmdAddVehicle"] = new FakeMenu { Shown = context, Items = [DropDown("Gear", new FakeMenu { Shown = gear })] };

        IReadOnlyList<ShownMenu> shown = Actions().OpenMenu(Context(), "cmdAddVehicle", "Gear");

        Assert.Equal([context, gear], shown);
        Assert.True(_access.Menus["cmdAddVehicle"].Closed);
    }

    [Fact]
    public void An_invoked_item_is_the_only_one_invoked_and_a_menu_it_leaves_open_is_closed()
    {
        FakeMenu gear = new() { Items = [Leaf("Add"), Leaf("Sell")], Record = step => _calls.Add($"{step}:gear") };
        FakeMenu special = new() { Items = [DropDown("Gear", gear)], Record = step => _calls.Add($"{step}:special") };
        Strip(new FakeStrip(), DropDown("Special", special));

        Actions().InvokeMenu(Context(), "menuStrip", "Special > Gear > Add");

        Assert.Equal(["open:Special", "open:Gear", "invoke:Add", "close:gear", "close:special"], _calls);
    }

    [Fact]
    public void No_escape_is_pressed_once_the_item_opened_another_window()
    {
        FakeMenu special = new() { Items = [new PathItem("Options", true, true, null, () => _active = 2)] };
        FakeStrip strip = new() { HasFocusedItem = true };
        Strip(strip, DropDown("Special", special));

        Actions().InvokeMenu(Context(), "menuStrip", "Special > Options");

        Assert.False(special.Closed);
        Assert.Equal(0, strip.Escapes);
    }

    [Theory]
    [InlineData("Special > Nothing", false, nameof(ActionFailureKind.NoItem), "'Gear'")]
    [InlineData("Special > Twin", false, nameof(ActionFailureKind.NoItem), "2 items 'Twin'")]
    [InlineData("Special > Disabled", false, nameof(ActionFailureKind.NotFound), "disabled")]
    [InlineData("Special > Disabled", true, nameof(ActionFailureKind.NotFound), "disabled")]
    [InlineData("Special > Hidden", true, nameof(ActionFailureKind.NotFound), "off screen")]
    [InlineData("Special > Add", false, nameof(ActionFailureKind.WrongType), "no drop-down")]
    [InlineData("Special > Gear", true, nameof(ActionFailureKind.WrongType), "openMenu opens it")]
    [InlineData("Special > Fixed", true, nameof(ActionFailureKind.WrongType), "cannot be invoked")]
    [InlineData("Special > Broken", false, nameof(ActionFailureKind.NoMenu), "No drop-down")]
    public void Every_failure_closes_what_was_opened_and_invokes_nothing(string path, bool invoke, string kind, string message)
    {
        FakeMenu special = new()
        {
            Items =
            [
                DropDown("Gear", new FakeMenu()),
                Leaf("Add"),
                Leaf("Twin"),
                Leaf("Twin"),
                Leaf(Path.Combine("recent", "Hero.chum")),
                Leaf("Disabled") with { Enabled = false },
                Leaf("Hidden") with { OnScreen = false },
                new PathItem("Fixed", true, true, null, null),
                new PathItem("Broken", true, true, () => throw new ActionFailedException(ActionFailureKind.NoMenu, "No drop-down opened."), null),
            ],
        };
        Strip(new FakeStrip(), DropDown("Special", special));

        ActionFailedException error = Assert.Throws<ActionFailedException>(() =>
        {
            if (invoke)
            {
                Actions().InvokeMenu(Context(), "menuStrip", path);
            }
            else
            {
                Actions().OpenMenu(Context(), "menuStrip", path);
            }
        });

        Assert.Equal(kind, error.Kind.ToString());
        Assert.Contains(message, error.Message);
        Assert.DoesNotContain("Hero.chum", error.Message);
        Assert.True(special.Closed);
        Assert.DoesNotContain(_calls, call => call.StartsWith("invoke:", StringComparison.Ordinal));
    }

    [Fact]
    public void An_item_that_opens_a_drop_down_or_a_window_no_capture_shows_fails_the_action()
    {
        FakeMenu special = new() { Items = [Leaf("Add")] };
        FakeMenu dropDown = new();
        Strip(new FakeStrip(), DropDown("Special", special));
        _access.Opened = new OpenedSince(dropDown, null);

        ActionFailedException menu = Assert.Throws<ActionFailedException>(() => Actions().InvokeMenu(Context(), "menuStrip", "Special > Add"));

        Assert.Equal(ActionFailureKind.WrongType, menu.Kind);
        Assert.True(dropDown.Closed);
        Assert.True(special.Closed);

        _access.Opened = new OpenedSince(null, "Dice Roller");

        ActionFailedException window = Assert.Throws<ActionFailedException>(() => Actions().InvokeMenu(Context(), "menuStrip", "Special > Add"));

        Assert.Equal(ActionFailureKind.Other, window.Kind);
        Assert.Contains("'Dice Roller'", window.Message);
    }

    [Fact]
    public void An_item_right_on_the_strip_is_not_invoked()
    {
        Strip(new FakeStrip(), Leaf("About"));

        ActionFailedException error = Assert.Throws<ActionFailedException>(() => Actions().InvokeMenu(Context(), "menuStrip", "About"));

        Assert.Equal(ActionFailureKind.WrongType, error.Kind);
        Assert.Empty(_calls);
    }

    [Fact]
    public void A_menu_or_a_selected_strip_item_that_stays_fails_the_action()
    {
        ShownMenu pictured = Menu("special", new Rectangle(105, 52, 4, 3), Color.Red);
        Strip(new FakeStrip(), DropDown("Special", new FakeMenu { Shown = pictured, StaysOpen = true }));

        ActionFailedException stays = Assert.Throws<ActionFailedException>(() => Actions().OpenMenu(Context(), "menuStrip", "Special"));

        Assert.Equal(ActionFailureKind.Other, stays.Kind);
        Assert.Throws<ArgumentException>(() => pictured.Picture.Width);

        FakeStrip focused = new() { HasFocusedItem = true, KeepsFocus = true };
        Strip(focused, DropDown("Special", new FakeMenu { Shown = Menu("special", new Rectangle(105, 52, 4, 3), Color.Red) }));

        ActionFailedException kept = Assert.Throws<ActionFailedException>(() => Actions().OpenMenu(Context(), "menuStrip", "Special"));

        Assert.Equal(ActionFailureKind.Other, kept.Kind);
        Assert.Equal(1, focused.Escapes);
    }

    [Fact]
    public void The_next_capture_shows_every_menu_where_it_stood_and_its_tree_has_a_node_for_each()
    {
        SessionMenu session = new();
        ShownMenu outer = Menu("special", new Rectangle(105, 52, 4, 3), Color.Red);
        // Reaches past the window's right edge, so the picture grows.
        ShownMenu inner = Menu("gear", new Rectangle(118, 55, 4, 3), Color.Blue);
        session.Hold("menuStrip", [outer, inner], Window);

        using Bitmap captured = session.Capture(() => new WindowPicture(Filled(new Size(20, 10), Color.White), new Rectangle(100, 50, 20, 10), Window));
        IReadOnlyList<UiNode> tree = session.Describe([Root]);

        Assert.Equal(new Size(22, 10), captured.Size);
        Assert.Equal(Color.Red.ToArgb(), captured.GetPixel(5, 2).ToArgb());
        Assert.Equal(Color.Blue.ToArgb(), captured.GetPixel(21, 5).ToArgb());
        Assert.Equal(TooltipPicture.Fill.ToArgb(), captured.GetPixel(21, 0).ToArgb());
        Assert.Equal(["Career", "", "special item", "", "gear item"], tree.Select(node => node.Name));
        Assert.Equal([0L, 1L, 0L, 3L], tree.Skip(1).Select(node => (long)node.Parent!));
        Assert.Equal(["special", "gear"], tree.Where(node => node.ControlType == "ControlType.Menu").Select(node => node.AutomationId));
    }

    [Fact]
    public void Forgetting_pending_menus_disposes_every_picture()
    {
        SessionMenu session = new();
        ShownMenu outer = Menu("special", new Rectangle(105, 52, 4, 3), Color.Red);
        ShownMenu inner = Menu("gear", new Rectangle(110, 55, 4, 3), Color.Blue);
        session.Hold("menuStrip", [outer, inner], Window);

        session.Drop();

        Assert.False(session.Pending);
        Assert.Throws<ArgumentException>(() => outer.Picture.Width);
        Assert.Throws<ArgumentException>(() => inner.Picture.Width);
    }

    [Fact]
    public void A_side_performs_both_actions_on_its_own_copy()
    {
        string directory = Directory.CreateTempSubdirectory("parity-paths-").FullName;
        try
        {
            ScriptedUiDriver driver = new();
            ParityCase parityCase = new(
                "build-test", "test.chum", "test.chum", Parity.Cases.CharacterMode.Build,
                [new OpenMenuAction("menuStrip", "Special"), new CaptureAction("menu"), new InvokeMenuAction("menuStrip", "Special > Add")]);
            Assert.True(parityCase.Acts);

            SideRun run = new SideExecutor(driver).Run(
                "canonical", "app.exe", parityCase, "character.chum", new UiTiming(TimeSpan.Zero, TimeSpan.Zero), null,
                name => Path.Combine(directory, $"{name}.png"));

            Assert.False(run.Failed);
            Assert.Equal(["openMenu:menuStrip=Special", "capture", "invokeMenu:menuStrip=Special > Add"], driver.Calls.Skip(1));
        }
        finally
        {
            Directory.Delete(directory, recursive: true);
        }
    }

    private ControlActions Actions() => new(_access);

    private ActionContext Context() => new(() => _active, () => _active, new DialogSafeCaller(), () => { }, 1);

    private void Strip(FakeStrip strip, params PathItem[] items) => _access.Strips["menuStrip"] = strip.With(items);

    private PathItem DropDown(string name, FakeMenu menu) => new(
        name,
        true,
        true,
        () =>
        {
            _calls.Add($"open:{name}");
            return menu;
        },
        null);

    private PathItem Leaf(string name) => new(name, true, true, null, () => _calls.Add($"invoke:{name}"));

    private static IReadOnlyList<ParityAction> Expand(CaseActionType type, string? control, string? item) => new ActionExpander().Expand(
        [new CaseAction { Type = type, Control = control, Item = item }], new Dictionary<string, List<CaseAction>>(), "actions");

    private static string Refusal(CaseActionType type, string? control, string? item) =>
        Assert.Throws<InvalidDataException>(() => Expand(type, control, item)).Message;

    private static ShownMenu Menu(string automationId, Rectangle bounds, Color color) => new(
        automationId, "WindowsForms10.Window.20808.app.0.1", bounds,
        [new ShownMenuItem($"{automationId} item", true, bounds)], Filled(bounds.Size, color));

    private static Bitmap Filled(Size size, Color color)
    {
        Bitmap bitmap = new(size.Width, size.Height);
        using Graphics graphics = Graphics.FromImage(bitmap);
        graphics.Clear(color);
        return bitmap;
    }

    private static readonly UiNode Root = new()
    {
        Parent = null,
        AutomationId = "frmCareer",
        Name = "Career",
        ControlType = "ControlType.Window",
        ClassName = "WindowsForms10.Window.8.app.0.1",
        Enabled = true,
        Bounds = new UiBounds { X = 100, Y = 50, Width = 20, Height = 10 },
    };
}
