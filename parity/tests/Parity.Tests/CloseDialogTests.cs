using Parity.Capture.Execution;
using Parity.Capture.Ui;
using Parity.Cases;
using Parity.Contracts.ParityCases;
using Parity.Tests.Fakes;

namespace Parity.Tests;

public sealed class CloseDialogTests : IDisposable
{
    private readonly string _directory = Directory.CreateTempSubdirectory("parity-close-").FullName;
    private readonly FakeDialogDesktop _desktop = new();

    public void Dispose() => Directory.Delete(_directory, recursive: true);

    [Fact]
    public void The_action_takes_no_field()
    {
        ParityAction action = Assert.Single(Expand(new CaseAction { Type = CaseActionType.CloseDialog }));

        Assert.IsType<CloseDialogAction>(action);
        Assert.Equal("closeDialog", action.Describe());
    }

    [Fact]
    public void The_action_is_refused_with_any_field()
    {
        CaseAction[] refused =
        [
            new() { Type = CaseActionType.CloseDialog, Name = "dialog" },
            new() { Type = CaseActionType.CloseDialog, Label = "Options" },
            new() { Type = CaseActionType.CloseDialog, Milliseconds = 1 },
            new() { Type = CaseActionType.CloseDialog, Optional = true },
            new() { Type = CaseActionType.CloseDialog, Control = "cmdCancel" },
            new() { Type = CaseActionType.CloseDialog, Value = "Example" },
            new() { Type = CaseActionType.CloseDialog, Item = "Example" },
            new() { Type = CaseActionType.CloseDialog, Button = 0 },
        ];

        Assert.All(refused, action => Assert.Contains("'closeDialog'", Assert.Throws<InvalidDataException>(() => Expand(action)).Message));
    }

    [Fact]
    public void A_case_that_closes_a_dialog_acts_on_the_app()
    {
        Assert.True(new ParityCase("example", "a.chum", "a.chum", "build", [new CloseDialogAction()]).Acts);
    }

    [Fact]
    public void A_dialog_that_closes_was_asked_once()
    {
        _desktop.Effect = () =>
        {
            _desktop.DialogOpen = false;
            _desktop.Active = FakeDialogDesktop.Main;
        };

        _desktop.Closer.Close(_desktop.Context, FakeDialogDesktop.Main);

        Assert.Equal([FakeDialogDesktop.Dialog], _desktop.Asked);
        Assert.Equal(1, _desktop.Settled);
    }

    [Fact]
    public void A_question_over_the_dialog_is_an_effect()
    {
        _desktop.Effect = () => _desktop.Active = FakeDialogDesktop.Question;

        _desktop.Closer.Close(_desktop.Context, FakeDialogDesktop.Main);

        Assert.Equal([FakeDialogDesktop.Dialog], _desktop.Asked);
    }

    [Fact]
    public void A_dialog_that_stays_active_fails_as_no_change()
    {
        ActionFailedException failure = Assert.Throws<ActionFailedException>(
            () => _desktop.Closer.Close(_desktop.Context, FakeDialogDesktop.Main));

        Assert.Equal(ActionFailureKind.NoChange, failure.Kind);
        Assert.Equal([FakeDialogDesktop.Dialog], _desktop.Asked);
    }

    [Fact]
    public void Nothing_is_sent_to_the_main_window_or_a_question()
    {
        foreach (IntPtr window in new[] { FakeDialogDesktop.Main, FakeDialogDesktop.Question })
        {
            _desktop.Active = window;

            ActionFailedException failure = Assert.Throws<ActionFailedException>(
                () => _desktop.Closer.Close(_desktop.Context, FakeDialogDesktop.Main));

            Assert.Equal(ActionFailureKind.WrongType, failure.Kind);
            // Only a question has an action of its own, which the failure names.
            Assert.Equal(window == FakeDialogDesktop.Question, failure.Message.Contains("answer", StringComparison.Ordinal));
        }

        Assert.Empty(_desktop.Asked);
    }

    [Fact]
    public void A_side_asks_its_session_once()
    {
        ScriptedUiDriver driver = new();

        SideRun run = Run(driver, new CloseDialogAction());

        Assert.False(run.Failed, run.Failure);
        Assert.Single(driver.Calls, "closeDialog");
    }

    private static IReadOnlyList<ParityAction> Expand(CaseAction action) => new ActionExpander().Expand([action], new Dictionary<string, List<CaseAction>>(), "test");

    private SideRun Run(ScriptedUiDriver driver, params ParityAction[] actions) => new SideExecutor(driver).Run(
        "canonical",
        "app.exe",
        new ParityCase("example", "character.chum", "character.chum", "build", actions),
        "character.chum",
        new UiTiming(TimeSpan.Zero, TimeSpan.Zero),
        null,
        name => Path.Combine(_directory, $"{name}.png"));
}
