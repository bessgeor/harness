using System.Diagnostics;
using System.Text.Json;

namespace Parity.ModelClosure.Tests;

/// <summary>The block of the harness's .NET pack, started as the harness starts it, over the tool itself.</summary>
public sealed class PackBlockTests
{
    private static readonly string Assembly = typeof(PackBlockTests).Assembly.Location;

    [Theory]
    [InlineData("CleanModel", "passed", 0)]
    [InlineData("DirectModel", "failed", 1)]
    [InlineData("SwitchModel", "failed", 2)]
    public void TheBlockAnswersWithTheReportOfTheTool(string root, string outcome, int uses)
    {
        JsonElement answer = Run(root);
        Assert.Equal(outcome, answer.GetProperty("outcome").GetString());
        Assert.Equal(uses, answer.GetProperty("findings").GetArrayLength());
        Assert.Equal(uses, answer.GetProperty("output").GetProperty("findings").GetArrayLength());
    }

    [Fact]
    public void AMissingRootHasNoReport()
    {
        JsonElement answer = Run("NoSuchModel");
        Assert.Equal("failed", answer.GetProperty("outcome").GetString());
        Assert.False(answer.TryGetProperty("output", out _));
    }

    private static JsonElement Run(string root)
    {
        string folder = Directory.CreateTempSubdirectory("pack-block-").FullName;
        try
        {
            string request = Path.Combine(folder, "request.json");
            string answer = Path.Combine(folder, "answer.json");
            File.WriteAllText(request, JsonSerializer.Serialize(new
            {
                folders = new { proof = folder },
                input = new
                {
                    app = Path.GetDirectoryName(Assembly),
                    measure = new
                    {
                        assembly = Path.GetFileName(Assembly),
                        root = "Parity.ModelClosure.Tests.Models." + root,
                        forbiddenNamespaces = new[] { "System.Xml" },
                        targetFramework = ".NETCoreApp,",
                    },
                },
            }));
            string tool = typeof(ClosureWalker).Assembly.Location;
            using Process block = Process.Start(new ProcessStartInfo(
                "node", [Script(), "dotnet", tool, request, answer]))!;
            block.WaitForExit();
            Assert.Equal(0, block.ExitCode);
            return JsonDocument.Parse(File.ReadAllText(answer)).RootElement.Clone();
        }
        finally
        {
            Directory.Delete(folder, true);
        }
    }

    private static string Script()
    {
        DirectoryInfo? folder = new(AppContext.BaseDirectory);
        while (folder is not null)
        {
            string script = Path.Combine(folder.FullName, "workflow", "packs", "dotnet", "model-closure.mjs");
            if (File.Exists(script))
            {
                return script;
            }

            folder = folder.Parent;
        }

        throw new InvalidOperationException("The harness has no .NET pack above the tests.");
    }
}
