using System.Text.Json;
using System.Text.RegularExpressions;
using ParityCasesContract = Parity.Contracts.ParityCases.ParityCases;
using WireCharacterEntry = Parity.Contracts.ParityCases.CharacterEntry;

namespace Parity.Cases;

/// <summary>Loads a case file and validates it against the fixtures it names.</summary>
public sealed class CaseFileLoader(ActionExpander expander, SavedModeReader modeReader)
{
    private static readonly Regex ScenarioName = new(@"^[a-z0-9][a-z0-9-]*\z", RegexOptions.CultureInvariant);

    private static readonly Regex ModeName = new(@"^[a-z][a-z0-9]*\z", RegexOptions.CultureInvariant);

    /// <param name="caseFilePath">The case file.</param>
    /// <param name="savedMode">Where a fixture says its mode, or null for a project whose fixtures have only one.</param>
    public CaseSuite Load(string caseFilePath, SavedMode? savedMode)
    {
        string fullPath = Path.GetFullPath(caseFilePath);
        if (!File.Exists(fullPath))
        {
            throw new CaseFileException(fullPath, "the case file does not exist.");
        }

        string json;
        try
        {
            json = File.ReadAllText(fullPath);
        }
        catch (Exception error) when (error is IOException or UnauthorizedAccessException)
        {
            throw new CaseFileException(fullPath, $"the case file cannot be read: {error.Message}", error);
        }

        ParityCasesContract document;
        try
        {
            document = ContractJson.ReadCases(json);
        }
        catch (Exception error) when (error is JsonException || error.GetType() == typeof(Exception))
        {
            // The generated converters throw a plain Exception for enum and length violations.
            throw new CaseFileException(fullPath, $"invalid case file: {error.Message}", error);
        }

        try
        {
            return Build(fullPath, document, savedMode);
        }
        catch (InvalidDataException error)
        {
            throw new CaseFileException(fullPath, error.Message, error);
        }
    }

    private CaseSuite Build(string caseFilePath, ParityCasesContract document, SavedMode? savedMode)
    {
        string caseDirectory = Path.GetDirectoryName(caseFilePath)!;
        List<ParityCase> cases = [];
        for (int index = 0; index < document.Characters.Count; index++)
        {
            cases.Add(BuildCase(caseDirectory, document, document.Characters[index], $"characters[{index}]", savedMode));
        }

        if (savedMode is null && cases.Select(item => item.Mode).Distinct().Count() > 1)
        {
            throw new InvalidDataException("the entries have several modes, but the project does not say where a file names its mode.");
        }

        string? duplicate = cases.GroupBy(item => item.Name, StringComparer.OrdinalIgnoreCase)
            .FirstOrDefault(group => group.Count() > 1)?.Key;
        if (duplicate is not null)
        {
            throw new InvalidDataException($"two characters produce the case name '{duplicate}'.");
        }

        return new CaseSuite(
            caseFilePath,
            ToInt(document.StartupDelaySeconds, "startupDelaySeconds"),
            ToInt(document.SettleMilliseconds, "settleMilliseconds"),
            cases);
    }

    private ParityCase BuildCase(
        string caseDirectory,
        ParityCasesContract document,
        WireCharacterEntry entry,
        string location,
        SavedMode? savedMode)
    {
        string characterPath = Path.GetFullPath(Path.Combine(caseDirectory, entry.Path));
        if (!File.Exists(characterPath))
        {
            throw new InvalidDataException($"{location}: fixture '{entry.Path}' does not exist.");
        }

        // The generated reader does not check the schema's pattern.
        string declared = ModeName.IsMatch(entry.Mode)
            ? entry.Mode
            : throw new InvalidDataException($"{location}: mode '{entry.Mode}' is not lower-case letters and digits starting with a letter.");
        string actual = savedMode is null ? declared : modeReader.Read(characterPath, savedMode);
        if (declared != actual)
        {
            throw new InvalidDataException(
                $"{location}: '{entry.Path}' is declared {declared} but the file is in {actual} mode.");
        }

        if ((entry.Scenario is null) != (entry.Actions is null))
        {
            throw new InvalidDataException($"{location}: 'scenario' and 'actions' are given together or not at all.");
        }

        if (entry.Actions is { Count: 0 })
        {
            throw new InvalidDataException($"{location}: 'actions' holds no action.");
        }

        if (entry.Scenario is not null && !ScenarioName.IsMatch(entry.Scenario))
        {
            throw new InvalidDataException(
                $"{location}: scenario '{entry.Scenario}' is not lower-case letters, digits and dashes starting with a letter or digit.");
        }

        IReadOnlyList<ParityAction> actions = entry.Actions is not null
            ? expander.Expand(entry.Actions, document.Sequences, $"{location}.actions")
            : document.ModeActions.TryGetValue(declared, out var modeActions)
                ? expander.Expand(modeActions, document.Sequences, $"modeActions.{declared}")
                : throw new InvalidDataException($"{location} has no actions of its own, and modeActions has none for the mode '{declared}'.");
        string? duplicateCapture = actions.OfType<CaptureAction>()
            .GroupBy(action => action.CaptureName, StringComparer.OrdinalIgnoreCase)
            .FirstOrDefault(group => group.Count() > 1)?.Key;
        if (duplicateCapture is not null)
        {
            throw new InvalidDataException($"{location}: capture name '{duplicateCapture}' is used twice.");
        }

        string name = $"{declared}-{Path.GetFileNameWithoutExtension(characterPath)}";
        if (entry.Scenario is not null)
        {
            name = $"{name}@{entry.Scenario}";
        }

        return new ParityCase(name, Path.GetFileName(characterPath), characterPath, declared, actions);
    }

    private static int ToInt(long value, string property) =>
        value is >= 0 and <= int.MaxValue
            ? (int)value
            : throw new InvalidDataException($"'{property}' is {value}, outside 0..{int.MaxValue}.");
}
