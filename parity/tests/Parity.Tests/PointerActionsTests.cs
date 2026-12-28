using System.Drawing;
using Parity.Capture.Execution;
using Parity.Capture.Ui;
using Parity.Cases;
using Parity.Contracts.ParityCases;
using Parity.Tests.Fakes;

namespace Parity.Tests;

public sealed class PointerActionsTests
{
    private static readonly Point Spot = new(100, 2);

    /// <summary>The middle of the fake's row.</summary>
    private static readonly Point Middle = new(40, 35);

    private readonly FakePressDesktop _desktop = new();
    private readonly FakeControlAccess _access = new();
    private readonly ManualTime _time = new();
    private readonly PointerActions _actions;
    private readonly ActionContext _context;
    private readonly List<TimeSpan> _sleeps = [];

    public PointerActionsTests()
    {
        _actions = new PointerActions(_desktop, _desktop, _desktop, _access, _time)
        {
            Sleep = pause =>
            {
                _sleeps.Add(pause);
                _time.Advance(pause);
            },
        };
        _context = new ActionContext(
            () => _desktop.Active, () => _desktop.Active, new DialogSafeCaller(), () => _desktop.Calls.Add("settle"), FakePressDesktop.AppProcess);
    }

    [Fact]
    public void The_pointer_actions_take_a_control_and_an_item_and_describe_both()
    {
        ParityAction node = Expand(new CaseAction { Type = CaseActionType.PointerClick, Control = "treGear", Item = "a=b" });
        ParityAction picture = Expand(new CaseAction { Type = CaseActionType.PointerClick, Control = "imgNotes" });
        ParityAction row = Expand(new CaseAction { Type = CaseActionType.DoubleClick, Control = "lstGear", Item = "Commlink" });

        Assert.Equal(new PointerClickAction("treGear", "a=b"), node);
        Assert.Equal("pointerClick:treGear=a=b", node.Describe());
        Assert.Equal(new PointerClickAction("imgNotes"), picture);
        Assert.Equal("pointerClick:imgNotes", picture.Describe());
        Assert.Equal(new DoubleClickAction("lstGear", "Commlink"), row);
        Assert.Equal("doubleClick:lstGear=Commlink", row.Describe());
    }

    [Theory]
    [InlineData(CaseActionType.PointerClick, null, null, "'pointerClick' requires 'control'")]
    [InlineData(CaseActionType.DoubleClick, "lstGear", null, "'doubleClick' requires 'item'")]
    [InlineData(CaseActionType.PointerClick, "tre=Gear", "Commlink", "'pointerClick' takes no '=' in 'control'")]
    [InlineData(CaseActionType.PointerClick, "treGear", "  ", "may be blank")]
    [InlineData(CaseActionType.DoubleClick, "  ", "Commlink", "may be blank")]
    [InlineData(CaseActionType.DoubleClick, "lstGear", " ", "may be blank")]
    public void A_pointer_action_without_what_it_needs_is_refused(CaseActionType type, string? control, string? item, string refusal)
    {
        InvalidDataException error = Assert.Throws<InvalidDataException>(() => Expand(new CaseAction { Type = type, Control = control, Item = item }));

        Assert.Contains(refusal, error.Message);
    }

    [Fact]
    public void A_side_performs_the_pointer_actions_which_act_on_the_app()
    {
        string directory = Directory.CreateTempSubdirectory("parity-press-").FullName;
        try
        {
            ScriptedUiDriver driver = new();
            ParityCase parityCase = new(
                "build-test", "test.chum", "test.chum", "build",
                [new PointerClickAction("treGear", "Commlink"), new PointerClickAction("imgNotes"), new DoubleClickAction("lstGear", "Medkit")]);

            SideRun run = new SideExecutor(driver).Run(
                "canonical", "app.exe", parityCase, "character.chum", new UiTiming(TimeSpan.Zero, TimeSpan.Zero), null,
                name => Path.Combine(directory, $"{name}.png"));

            Assert.False(run.Failed);
            Assert.Equal(["pointerClick:treGear=Commlink", "pointerClick:imgNotes", "doubleClick:lstGear=Medkit"], driver.Calls.Skip(1));
            Assert.True(parityCase.Acts);
            Assert.True(new ParityCase("build-test", "test.chum", "test.chum", "build", [new DoubleClickAction("lstGear", "Medkit")]).Acts);
        }
        finally
        {
            Directory.Delete(directory, recursive: true);
        }
    }

    [Fact]
    public void A_node_is_activated_moved_to_checked_pressed_once_and_the_pointer_goes_back()
    {
        _desktop.Effect = () => _desktop.Selected = true;

        _actions.PointerClick(_context, "treGear", "Commlink", Spot);

        Assert.Equal(
            ["activate", "row treGear=Commlink of a tree", "hit test", "move 40,35", "foreground", "hit test", "press 1", "settle", "move 100,2"],
            _desktop.Calls);
        Assert.Equal(Spot, _desktop.Position);
    }

    [Fact]
    public void A_double_click_is_two_presses_in_one_and_is_done_once_another_window_is_active()
    {
        // The dialog is on its way at first, then there.
        _desktop.Effect = () => _desktop.Active = IntPtr.Zero;
        PointerActions actions = new(_desktop, _desktop, _desktop, _access, _time)
        {
            Sleep = pause =>
            {
                _time.Advance(pause);
                _desktop.Active = FakePressDesktop.Dialog;
            },
        };

        actions.DoubleClick(_context, "lstGear", "Medkit", Spot);

        Assert.Equal(
            ["activate", "row lstGear=Medkit", "hit test", "move 40,35", "foreground", "hit test", "press 2", "settle", "move 100,2"],
            _desktop.Calls);
    }

    [Fact]
    public void A_picture_is_pressed_in_the_middle_of_the_first_one_the_mouse_reaches()
    {
        IntPtr second = FakePressDesktop.Control + 1;
        _desktop.Pictures.Add(new PressTarget(second, new Rectangle(100, 40, 20, 20), PressKind.Picture));
        _desktop.WindowUnderPointer = second;
        _desktop.Effect = () => _desktop.Active = FakePressDesktop.Dialog;

        _actions.PointerClick(_context, "imgNotes", null, Spot);

        Assert.Contains("move 110,50", _desktop.Calls);
        Assert.DoesNotContain("move 70,40", _desktop.Calls);
        Assert.Contains("press 1", _desktop.Calls);
        Assert.Equal(Spot, _desktop.Position);
    }

    [Fact]
    public void A_picture_the_mouse_does_not_reach_is_not_pressed()
    {
        _desktop.WindowUnderPointer = FakePressDesktop.Control + 1;

        ActionFailedException error = Assert.Throws<ActionFailedException>(() => _actions.PointerClick(_context, "imgNotes", null, Spot));

        Assert.Equal(ActionFailureKind.Other, error.Kind);
        Assert.DoesNotContain("press 1", _desktop.Calls);
    }

    [Theory]
    [InlineData("covered", "does not reach")]
    [InlineData("outside", "does not reach")]
    [InlineData("another row", "does not find the wanted row")]
    public void Nothing_is_pressed_or_moved_where_the_mouse_would_not_reach_the_row(string what, string message)
    {
        if (what == "covered")
        {
            _desktop.WindowUnderPointer = FakePressDesktop.Control + 1;
        }
        else if (what == "outside")
        {
            _desktop.Bounds = new Rectangle(0, 0, 30, 30);
        }
        else
        {
            _desktop.RowUnderPointer = false;
        }

        ActionFailedException error = Assert.Throws<ActionFailedException>(() => _actions.DoubleClick(_context, "lstGear", "Medkit", Spot));

        Assert.Equal(ActionFailureKind.Other, error.Kind);
        Assert.Contains(message, error.Message);
        Assert.DoesNotContain(_desktop.Calls, call => call.StartsWith("press", StringComparison.Ordinal) || call.StartsWith("move", StringComparison.Ordinal));
    }

    [Fact]
    public void Nothing_is_pressed_once_something_covers_the_point_after_the_pointer_came()
    {
        _desktop.Moved = point => _desktop.WindowUnderPointer = point == Middle ? FakePressDesktop.Control + 1 : FakePressDesktop.Control;

        Assert.Throws<ActionFailedException>(() => _actions.DoubleClick(_context, "lstGear", "Medkit", Spot));

        Assert.DoesNotContain("press 2", _desktop.Calls);
        Assert.Equal(Spot, _desktop.Position);
    }

    [Fact]
    public void Nothing_is_pressed_while_another_window_is_in_front()
    {
        _desktop.InForeground = false;

        Assert.Throws<WindowActivationException>(() => _actions.DoubleClick(_context, "lstGear", "Medkit", Spot));

        Assert.DoesNotContain("press 2", _desktop.Calls);
        Assert.Equal(Spot, _desktop.Position);
    }

    [Theory]
    [InlineData(true)]
    [InlineData(false)]
    public void Nothing_is_pressed_when_somebody_moved_the_mouse_or_holds_a_button(bool moved)
    {
        if (moved)
        {
            _desktop.Moved = point => _desktop.Position = point == Middle ? new Point(5, 5) : point;
        }
        else
        {
            _desktop.Held = true;
        }

        Assert.Throws<PointerException>(() => _actions.DoubleClick(_context, "lstGear", "Medkit", Spot));

        Assert.DoesNotContain("press 2", _desktop.Calls);
        Assert.Equal("move 100,2", _desktop.Calls[^1]);
    }

    [Fact]
    public void Nothing_is_pressed_when_the_mouse_moves_during_the_last_hit_test()
    {
        // The first hit test comes before the pointer does.
        _desktop.Tested = () => _desktop.Position = _desktop.Position == Middle ? new Point(5, 5) : _desktop.Position;

        Assert.Throws<PointerException>(() => _actions.DoubleClick(_context, "lstGear", "Medkit", Spot));

        Assert.DoesNotContain("press 2", _desktop.Calls);
        Assert.Equal(Spot, _desktop.Position);
    }

    [Fact]
    public void A_mouse_moved_during_the_press_fails_the_action_though_its_effect_came()
    {
        _desktop.Effect = () =>
        {
            _desktop.Selected = true;
            _desktop.Position = new Point(5, 5);
        };

        Assert.Throws<PointerException>(() => _actions.PointerClick(_context, "treGear", "Commlink", Spot));

        Assert.Contains("press 1", _desktop.Calls);
        Assert.DoesNotContain("settle", _desktop.Calls);
        Assert.Equal(Spot, _desktop.Position);
    }

    [Fact]
    public void A_node_already_selected_fails_as_no_change_without_a_move()
    {
        _desktop.Selected = true;

        ActionFailedException error = Assert.Throws<ActionFailedException>(() => _actions.PointerClick(_context, "treGear", "Commlink", Spot));

        Assert.Equal(ActionFailureKind.NoChange, error.Kind);
        Assert.Equal(["activate", "row treGear=Commlink of a tree"], _desktop.Calls);
    }

    [Theory]
    [InlineData("a node not selected", "is not selected")]
    [InlineData("a double click", "did not change")]
    [InlineData("a picture", "did not change")]
    public void A_press_without_its_effect_fails_as_no_change_with_the_pointer_back_and_its_menu_closed(string what, string message)
    {
        FakeMenu menu = new();
        _access.Opened = new OpenedSince(menu, null);
        Action press = what switch
        {
            "a node not selected" => () => _actions.PointerClick(_context, "treGear", "Commlink", Spot),
            "a double click" => () => _actions.DoubleClick(_context, "lstGear", "Medkit", Spot),
            _ => () => _actions.PointerClick(_context, "imgNotes", null, Spot),
        };

        ActionFailedException error = Assert.Throws<ActionFailedException>(press);

        Assert.Equal(ActionFailureKind.NoChange, error.Kind);
        Assert.Contains(message, error.Message);
        Assert.True(menu.Closed);
        Assert.Equal(Spot, _desktop.Position);
        Assert.DoesNotContain("settle", _desktop.Calls);
        // It waited for the effect before it gave up.
        Assert.True(_sleeps.Sum(pause => pause.TotalMilliseconds) >= PointerActions.EffectTimeout.TotalMilliseconds);
    }

    [Fact]
    public void A_press_waits_until_the_double_click_time_since_the_last_one_has_passed()
    {
        _desktop.Effect = () => _desktop.Selected = true;
        _actions.PointerClick(_context, "treGear", "Commlink", Spot);
        Assert.Empty(_sleeps);
        _desktop.Selected = false;

        _actions.PointerClick(_context, "treGear", "Commlink", Spot);

        Assert.Equal([_desktop.DoubleClickTime + PointerActions.DoubleClickMargin], _sleeps);
    }

    [Fact]
    public void A_tooltip_that_stays_up_after_the_press_fails_the_action()
    {
        _desktop.Effect = () => _desktop.Selected = true;
        _desktop.TooltipStays = true;

        ActionFailedException error = Assert.Throws<ActionFailedException>(() => _actions.PointerClick(_context, "treGear", "Commlink", Spot));

        Assert.Contains("A tooltip stays up", error.Message);
        Assert.Equal(Spot, _desktop.Position);
    }

    private static ParityAction Expand(CaseAction action) =>
        Assert.Single(new ActionExpander().Expand([action], new Dictionary<string, List<CaseAction>>(), "actions"));

    private sealed class ManualTime : TimeProvider
    {
        private long _ticks;

        public override long TimestampFrequency => TimeSpan.TicksPerSecond;

        public override long GetTimestamp() => _ticks;

        public void Advance(TimeSpan time) => _ticks += time.Ticks;
    }
}
