using System.Globalization;
using Parity.Cases;
using static Parity.Cases.OptionArguments;

namespace Parity.Capture.Run;

/// <summary>Parses <c>--name value</c> options; unknown options and missing values are errors.</summary>
internal sealed class CaptureOptionsParser
{
    public const string Usage = """
        Usage: npm run parity -- [options]

        npm run parity gives the options that say what the app under test is; without it they are needed:

          --canonical-exe <path>     the released app's executable (verified by SHA-256, never modified)
          --canonical-sha256 <hash>  the SHA-256 it must have
          --support-files <names>    files and folders beside it that both staged apps get, comma-separated
                                     (default: none)
          --app-registry-key <key>   key under HKEY_CURRENT_USER with the app's options, which key the cache
          --app-registry-ignored <starts>
                                     how the names of the values under that key start that are no options,
                                     comma-separated, such as recently used files (default: none)
          --saved-mode <root/element>
                                     where a character file says the mode it was saved in: its root element and
                                     the element below it (default: none, every file has the same mode)
          --saved-modes <text=mode>  the mode each text of that element stands for, comma-separated; given
                                     together with --saved-mode

        Options of a run:

          --case <names>             case names or character file names, comma-separated (default: all)
          --capture <names>          capture names to write, comma-separated (default: all; every action still runs)
          --settings-overlay <dir>   folder copied over both staged apps, e.g. <dir>/settings/default.xml;
                                     must be outside the repository or under out/
          --canonical-cache <dir>    reuse canonical sides stored by earlier runs with the same inputs, and store
                                     completed ones; must be outside the repository or under out/ (default: off)
          --ui-tree                  record the candidate's UI Automation tree after each capture in
                                     ui-trees/<case>/<capture>.json (default: off)
          --threshold <ratio>        largest passing share of differing pixels (default: 0, no pixel may differ)
          --case-file <path>         default: parity/cases/characters.json
          --candidate-exe <path>     default: the canonical executable's file name in out/candidate/bin/
          --runs-dir <path>          default: out/runs
          --run-folder-file <path>   file that receives the run folder's full path once the folder exists
          --repo-root <path>         default: the current directory
          --environment-fingerprint-file <path>
                                     write the SHA-256 of the screens, scale, OS build, Windows colour and text
                                     settings and app options the canonical cache keys on, then exit with 0
                                     without running a case
          --help

        Exit status: 0 all passed, 1 visual differences, 2 execution failures, 3 setup error.
        """;

    public CaptureOptions Parse(IReadOnlyList<string> args)
    {
        CaptureOptions options = new();
        List<string> cases = [];
        List<string> captures = [];
        string? savedMode = null;
        string? savedModes = null;
        for (int index = 0; index < args.Count; index++)
        {
            string option = args[index];
            switch (option)
            {
                case "--help" or "-h":
                    options = options with { Help = true };
                    break;
                case "--case":
                    cases.AddRange(List(Value(args, ref index)));
                    break;
                case "--capture":
                    captures.AddRange(List(Value(args, ref index)));
                    break;
                case "--settings-overlay":
                    options = options with { SettingsOverlay = Value(args, ref index) };
                    break;
                case "--canonical-cache":
                    options = options with { CanonicalCache = Value(args, ref index) };
                    break;
                case "--ui-tree":
                    options = options with { UiTree = true };
                    break;
                case "--threshold":
                    options = options with { Threshold = Threshold(Value(args, ref index)) };
                    break;
                case "--case-file":
                    options = options with { CaseFile = Value(args, ref index) };
                    break;
                case "--canonical-exe":
                    options = options with { CanonicalExecutable = Value(args, ref index) };
                    break;
                case "--canonical-sha256":
                    options = options with { CanonicalSha256 = Sha256(Value(args, ref index)) };
                    break;
                case "--support-files":
                    options = options with { SupportFiles = [.. List(Value(args, ref index)).Select(SupportFile)] };
                    break;
                case "--app-registry-key":
                    options = options with { AppRegistryKey = Value(args, ref index) };
                    break;
                case "--app-registry-ignored":
                    options = options with { AppRegistryIgnored = [.. List(Value(args, ref index))] };
                    break;
                case "--saved-mode":
                    savedMode = Value(args, ref index);
                    break;
                case "--saved-modes":
                    savedModes = Value(args, ref index);
                    break;
                case "--candidate-exe":
                    options = options with { CandidateExecutable = Value(args, ref index) };
                    break;
                case "--run-folder-file":
                    options = options with { RunFolderFile = Value(args, ref index) };
                    break;
                case "--runs-dir":
                    options = options with { RunsDirectory = Value(args, ref index) };
                    break;
                case "--environment-fingerprint-file":
                    options = options with { EnvironmentFingerprintFile = Value(args, ref index) };
                    break;
                case "--repo-root":
                    options = options with { RepositoryRoot = Path.GetFullPath(Value(args, ref index)) };
                    break;
                default:
                    throw new ArgumentException($"Unknown option '{option}'.");
            }
        }

        return options with { Cases = cases, Captures = captures, SavedMode = Saved(savedMode, savedModes) };
    }

    private static IEnumerable<string> List(string value) =>
        value.Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries);

    private static SavedMode? Saved(string? place, string? modes)
    {
        if (place is null && modes is null)
        {
            return null;
        }

        if (place?.Split('/') is not [{ Length: > 0 } root, { Length: > 0 } element])
        {
            throw new ArgumentException($"--saved-mode must be <root>/<element> and go with --saved-modes, got '{place}'.");
        }

        Dictionary<string, string> byText = [];
        foreach (string pair in List(modes ?? ""))
        {
            if (pair.Split('=') is not [{ Length: > 0 } text, { Length: > 0 } mode] || !byText.TryAdd(text, mode))
            {
                throw new ArgumentException($"--saved-modes takes each <text>=<mode> once, got '{pair}'.");
            }
        }

        return byText.Count > 0
            ? new SavedMode(root, element, byText)
            : throw new ArgumentException("--saved-modes is missing; it says what the texts of --saved-mode stand for.");
    }

    private static string Sha256(string value) =>
        value.Length == 64 && value.All(char.IsAsciiHexDigitLower)
            ? value
            : throw new ArgumentException($"--canonical-sha256 must be 64 hex digits in lower case, got '{value}'.");

    /// <summary>A name directly beside the executable, so that nothing outside its folder is copied.</summary>
    private static string SupportFile(string name) =>
        name is not ("." or "..") && name.IndexOfAny(['/', '\\', ':']) < 0
            ? name
            : throw new ArgumentException($"--support-files takes names without a folder, got '{name}'.");

    private static double Threshold(string value) =>
        double.TryParse(value, NumberStyles.Float, CultureInfo.InvariantCulture, out double threshold) && threshold is >= 0 and <= 1
            ? threshold
            : throw new ArgumentException($"--threshold must be a number from 0 to 1, got '{value}'.");
}
