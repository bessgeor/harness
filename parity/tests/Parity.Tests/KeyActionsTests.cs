using Parity.Capture.Execution;
using Parity.Capture.Ui;
using Parity.Cases;
using Parity.Contracts.ParityCases;
using Parity.Tests.Fakes;

namespace Parity.Tests;

public sealed class KeyActionsTests
{
    private readonly FakeKeyDesktop _desktop = new();
    private readonly FakeControlAccess _access = new();
    private readonly ManualTime _time = new();
    private readonly KeyActions _actions;
    private readonly ActionContext _context;
    private readonly List<TimeSpan> _sleeps = [];

    public KeyActionsTests()
    {
        _actions = new KeyActions(_desktop, _desktop, _access, _time)
        {
            Sleep = pause =>
            {
                _sleeps.Add(pause);
                _time.Advance(pause);
            },
        };
        _context = new ActionContext(
            () => _desktop.Active, () => _desktop.Active, new DialogSafeCaller(), () => _desktop.Calls.Add("settle"), 7);
    }

    [Theory]
    [InlineData("Delete")]
    [InlineData("Up")]
    [InlineData("Down")]
    [InlineData("Escape")]
    [InlineData("Space")]
    public void A_key_is_mapped_described_and_counts_as_acting(string key)
    {
        ParityAction action = Expand(new CaseAction { Type = CaseActionType.PressKey, Control = "treSpells", Item = key });

        Assert.Equal(new PressKeyAction("treSpells", key), action);
        Assert.Equal($"pressKey:treSpells={key}", action.Describe());
        Assert.True(new ParityCase("build-test", "test.chum", "test.chum", "build", [action]).Acts);
    }

    [Theory]
    [InlineData(null, "Delete", "'pressKey' requires 'control'")]
    [InlineData("treSpells", null, "'pressKey' requires 'item'")]
    [InlineData("  ", "Delete", "may be blank")]
    [InlineData("tre=Spells", "Delete", "'pressKey' takes no '=' in 'control'")]
    [InlineData("treSpells", "Enter", "presses only Delete, Up, Down, Escape, Space, not 'Enter'")]
    [InlineData("treSpells", "delete", "not 'delete'")]
    [InlineData("treSpells", "Delete+Space", "presses only")]
    public void A_key_action_without_what_it_needs_is_refused(string? control, string? item, string refusal)
    {
        InvalidDataException error = Assert.Throws<InvalidDataException>(
            () => Expand(new CaseAction { Type = CaseActionType.PressKey, Control = control, Item = item }));

        Assert.Contains(refusal, error.Message);
    }

    [Theory]
    [InlineData("Delete", "the tree lost a node")]
    [InlineData("Delete", "another node is selected")]
    [InlineData("Delete", "a window opened")]
    [InlineData("Space", "the node was checked")]
    [InlineData("Space", "a window opened")]
    [InlineData("Up", "the row moved")]
    [InlineData("Down", "the row moved")]
    [InlineData("Escape", "a window opened")]
    public void A_key_is_pressed_once_and_succeeds_on_its_own_effect(string key, string effect)
    {
        On(key);
        _desktop.Effect = () => Happen(effect);

        _actions.PressKey(_context, "control", key);

        Assert.Equal(["activate", "find control", "focus", "settle", "foreground", $"press {key}", "settle"], _desktop.Calls);
        Assert.Empty(_sleeps);
    }

    [Theory]
    [InlineData("Delete", "nothing")]
    [InlineData("Delete", "the node was checked")]
    [InlineData("Space", "nothing")]
    [InlineData("Space", "the tree lost a node")]
    [InlineData("Up", "nothing")]
    [InlineData("Down", "the tree lost a node")]
    [InlineData("Escape", "the row moved")]
    public void A_key_without_its_effect_fails_as_no_change_after_one_press(string key, string effect)
    {
        On(key);
        _desktop.Effect = () => Happen(effect);
        FakeMenu menu = new();
        _access.Opened = new OpenedSince(menu, null);

        ActionFailedException error = Assert.Throws<ActionFailedException>(() => _actions.PressKey(_context, "control", key));

        Assert.Equal(ActionFailureKind.NoChange, error.Kind);
        Assert.Single(_desktop.Calls, $"press {key}");
        Assert.True(menu.Closed);
        // It waited for the effect before it gave up.
        Assert.True(_sleeps.Sum(pause => pause.TotalMilliseconds) >= KeyActions.EffectTimeout.TotalMilliseconds);
    }

    [Theory]
    [InlineData("Up")]
    [InlineData("Down")]
    public void A_move_in_a_list_fails_when_another_window_becomes_active(string key)
    {
        On(key);
        _desktop.Effect = () =>
        {
            _desktop.Row = 1;
            _desktop.Active = FakeKeyDesktop.Dialog;
        };

        ActionFailedException error = Assert.Throws<ActionFailedException>(() => _actions.PressKey(_context, "control", key));

        Assert.Equal(ActionFailureKind.Other, error.Kind);
        Assert.Contains("made another window active", error.Message);
    }

    [Theory]
    [InlineData("Delete", "an edit box")]
    [InlineData("Space", "an edit box")]
    [InlineData("Up", "a tree")]
    [InlineData("Down", "another control")]
    [InlineData("Escape", "a tree")]
    public void A_control_of_another_type_gets_no_focus_and_no_key(string key, string control)
    {
        _desktop.Kind = control switch
        {
            "an edit box" => KeyTargetKind.EditBox,
            "a tree" => KeyTargetKind.Tree,
            _ => KeyTargetKind.Other,
        };

        ActionFailedException error = Assert.Throws<ActionFailedException>(() => _actions.PressKey(_context, "control", key));

        Assert.Equal(ActionFailureKind.WrongType, error.Kind);
        Assert.Equal(["activate", "find control"], _desktop.Calls);
    }

    [Theory]
    [InlineData("Delete")]
    [InlineData("Space")]
    public void A_tree_without_a_selected_node_is_refused_before_it_gets_the_focus(string key)
    {
        _desktop.Tree = new TreeReading(3, IntPtr.Zero);

        ActionFailedException error = Assert.Throws<ActionFailedException>(() => _actions.PressKey(_context, "control", key));

        Assert.Equal(ActionFailureKind.NoItem, error.Kind);
        Assert.Equal(["activate", "find control"], _desktop.Calls);
    }

    [Theory]
    [InlineData("the focus is elsewhere", "does not have the keyboard focus")]
    [InlineData("a window opened on the focus", "another window became active")]
    [InlineData("a key is held", "is held down")]
    public void Nothing_is_pressed_where_the_key_could_reach_something_else(string what, string message)
    {
        if (what == "the focus is elsewhere")
        {
            _desktop.Focused = false;
        }
        else if (what == "a window opened on the focus")
        {
            _desktop.Focusing = () => _desktop.Active = FakeKeyDesktop.Dialog;
        }
        else
        {
            _desktop.Held = true;
        }

        Exception error = Assert.ThrowsAny<Exception>(() => _actions.PressKey(_context, "control", "Delete"));

        Assert.IsType(what == "a key is held" ? typeof(KeyboardException) : typeof(ActionFailedException), error);
        Assert.Contains("nothing is pressed", error.Message, StringComparison.OrdinalIgnoreCase);
        Assert.Contains(message, error.Message);
        Assert.DoesNotContain("press Delete", _desktop.Calls);
    }

    [Fact]
    public void A_held_key_interrupts_the_side_so_that_it_runs_again()
    {
        ScriptedUiDriver driver = new();
        driver.PressFailures.Enqueue(new KeyboardException("scripted held key"));
        ParityCase parityCase = new("build-test", "test.chum", "test.chum", "build", [new PressKeyAction("treSpells", "Delete")]);

        SideRun run = new SideExecutor(driver).Run(
            "candidate", "candidate.exe", parityCase, "test.chum", new UiTiming(TimeSpan.Zero, TimeSpan.Zero), null, name => name);

        Assert.True(run.Interrupted);
        Assert.Equal("action 0 (pressKey:treSpells=Delete): keyboard: scripted held key", run.Failure);
    }

    [Fact]
    public void Nothing_is_pressed_while_another_window_is_in_front()
    {
        _desktop.InForeground = false;

        Assert.Throws<WindowActivationException>(() => _actions.PressKey(_context, "control", "Delete"));

        Assert.DoesNotContain("press Delete", _desktop.Calls);
    }

    private static ParityAction Expand(CaseAction action) =>
        Assert.Single(new ActionExpander().Expand([action], new Dictionary<string, List<CaseAction>>(), "actions"));

    /// <summary>The kind of control the key takes.</summary>
    private void On(string key) => _desktop.Kind = key is "Delete" or "Space" ? KeyTargetKind.Tree : KeyTargetKind.EditBox;

    private void Happen(string effect)
    {
        if (effect == "the tree lost a node")
        {
            _desktop.Tree = _desktop.Tree with { Nodes = _desktop.Tree.Nodes - 1 };
        }
        else if (effect == "another node is selected")
        {
            _desktop.Tree = _desktop.Tree with { Selected = 11 };
        }
        else if (effect == "the node was checked")
        {
            _desktop.Image = 2;
        }
        else if (effect == "the row moved")
        {
            _desktop.Row = 1;
        }
        else if (effect == "a window opened")
        {
            _desktop.Active = FakeKeyDesktop.Dialog;
        }
    }

    private sealed class ManualTime : TimeProvider
    {
        private long _ticks;

        public override long TimestampFrequency => TimeSpan.TicksPerSecond;

        public override long GetTimestamp() => _ticks;

        public void Advance(TimeSpan time) => _ticks += time.Ticks;
    }
}
