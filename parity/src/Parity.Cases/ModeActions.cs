using System.Text.Json;
using System.Text.Json.Nodes;
using System.Text.RegularExpressions;

namespace Parity.Cases;

/// <summary>
/// Reads case files of the form before <c>modeActions</c>, which held each mode's actions as <c>&lt;mode&gt;Actions</c>
/// beside the other fields. The workflow reads them the same way (<c>workflow/src/cases/mode-actions.ts</c>).
/// </summary>
internal static class ModeActions
{
    private const string Current = "modeActions";

    private static readonly Regex ListOfMode = new(@"^([a-z][a-z0-9]*)Actions\z", RegexOptions.CultureInvariant);

    /// <summary>The document with its modes' lists in <c>modeActions</c>; one that has it, or no such list, stays as it is.</summary>
    public static string Gathered(string json)
    {
        // Two fields of one name are a mistake that the contract's reader would pass over.
        if (JsonNode.Parse(json, documentOptions: new JsonDocumentOptions { AllowDuplicateProperties = false }) is not JsonObject document
            || document.ContainsKey(Current))
        {
            return json;
        }

        JsonObject lists = [];
        foreach ((string name, JsonNode? list) in document.ToList())
        {
            Match match = ListOfMode.Match(name);
            if (match.Success)
            {
                document.Remove(name);
                lists.Add(match.Groups[1].Value, list);
            }
        }

        if (lists.Count == 0)
        {
            return json;
        }

        document.Add(Current, lists);
        return document.ToJsonString();
    }
}
