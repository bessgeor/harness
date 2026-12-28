using System.Diagnostics;
using System.Text.Json;
using Parity.Tests.Fakes;

namespace Parity.Tests;

/// <summary>
/// The block that compares pictures, started with the command that its list names: it leaves the report and the
/// crops of the comparer started by itself, byte for byte, and answers with the report's status.
/// </summary>
public sealed class PicturesBlockTests : IDisposable
{
    private static readonly string Pack = Path.Combine(RepositoryPaths.Root, "workflow", "packs", "pictures");

    private readonly CaptureRunFolder _run = new();

    public void Dispose() => _run.Dispose();

    [Theory]
    [InlineData("same", "clear", 0)]
    [InlineData("pixel", "differences", 1)]
    [InlineData("comma", "differences", 1)]
    [InlineData("size", "differences", 1)]
    [InlineData("missing", "differences", 1)]
    [InlineData("untold", "analysis-failures", 1)]
    public void The_block_leaves_what_the_comparer_leaves(string difference, string status, int findings)
    {
        Add(difference);
        _run.WriteResults();
        string[] command = Command();
        Assert.InRange(Start(command[2], [command[3], "--run", _run.Root]), 0, 2);
        Dictionary<string, byte[]> expected = Compared();
        Directory.Delete(Path.Combine(_run.Root, "compare"), recursive: true);

        JsonElement answer = RunBlock(command);

        Assert.Equal(status == "clear" ? "passed" : "failed", answer.GetProperty("outcome").GetString());
        Assert.Equal(status, answer.GetProperty("output").GetProperty("status").GetString());
        Assert.Equal(findings, answer.GetProperty("findings").GetArrayLength());
        Dictionary<string, byte[]> left = Compared();
        Assert.Equal(expected.Keys.Order(), left.Keys.Order());
        Assert.All(expected, file => Assert.Equal(file.Value, left[file.Key]));
    }

    private void Add(string difference)
    {
        using Bitmap canonical = Drawn("1.5");
        using Bitmap candidate = Drawn(difference == "comma" ? "1,5" : "1.5");
        using Bitmap larger = CaptureRunFolder.Image(301, 200);
        switch (difference)
        {
            case "pixel":
                candidate.SetPixel(150, 100, Color.FromArgb(10, 20, 30));
                _run.Add("common", canonical, candidate);
                break;
            case "size":
                _run.Add("common", canonical, larger);
                break;
            case "missing":
                _run.AddMissingCandidate("common", canonical);
                break;
            case "untold":
                candidate.SetPixel(1, 1, Color.Black);
                _run.Add("common", canonical, candidate).Difference = 0.5;
                break;
            default:
                _run.Add("common", canonical, candidate);
                break;
        }
    }

    private static Bitmap Drawn(string text) => CaptureRunFolder.Image(
        300, 200, graphics => graphics.DrawString(text, SystemFonts.DefaultFont, Brushes.Black, 40, 60));

    /// <summary>The files of the run's <c>compare/</c> folder by their path in it.</summary>
    private Dictionary<string, byte[]> Compared()
    {
        string folder = Path.Combine(_run.Root, "compare");
        return Directory.EnumerateFiles(folder, "*", SearchOption.AllDirectories)
            .ToDictionary(file => Path.GetRelativePath(folder, file), File.ReadAllBytes);
    }

    private JsonElement RunBlock(string[] command)
    {
        string request = Path.Combine(_run.Root, "request.json");
        string answer = Path.Combine(_run.Root, "answer.json");
        object input = new { run = _run.Root, readText = true, textData = (string?)null };
        File.WriteAllText(request, JsonSerializer.Serialize(new { input }));
        Assert.Equal(0, Start(command[0], [.. command[1..], request, answer]));
        return JsonDocument.Parse(File.ReadAllText(answer)).RootElement.Clone();
    }

    /// <summary>The command of the pack's only block.</summary>
    private static string[] Command()
    {
        using JsonDocument list = JsonDocument.Parse(File.ReadAllText(Path.Combine(Pack, "blocks.json")));
        JsonElement block = Assert.Single(list.RootElement.GetProperty("blocks").EnumerateArray());
        return [.. block.GetProperty("command").EnumerateArray().Select(part => part.GetString()!)];
    }

    /// <summary>Starts a program in the pack's folder, as the harness does.</summary>
    private static int Start(string program, string[] arguments)
    {
        ProcessStartInfo start = new(program, arguments) { WorkingDirectory = Pack };
        using Process process = Process.Start(start)!;
        process.WaitForExit();
        return process.ExitCode;
    }
}
