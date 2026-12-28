using System.Xml;

namespace Parity.Cases;

/// <summary>Reads the mode a fixture file was saved in from the element the project names.</summary>
public sealed class SavedModeReader
{
    public string Read(string path, SavedMode saved)
    {
        try
        {
            return ReadElement(path, saved);
        }
        catch (Exception error) when (error is XmlException or IOException or UnauthorizedAccessException)
        {
            throw new InvalidDataException($"{path}: not a readable character file: {error.Message}", error);
        }
    }

    private static string ReadElement(string path, SavedMode saved)
    {
        using XmlReader reader = XmlReader.Create(path, new XmlReaderSettings { DtdProcessing = DtdProcessing.Prohibit });
        reader.MoveToContent();
        if (reader.Name != saved.Root)
        {
            throw new InvalidDataException($"{path}: the root element is <{reader.Name}>, not <{saved.Root}>.");
        }

        while (reader.Read())
        {
            if (reader.NodeType == XmlNodeType.Element && reader.Depth == 1 && reader.Name == saved.Element)
            {
                string value = reader.ReadElementContentAsString();
                return saved.Modes.TryGetValue(value, out string? mode)
                    ? mode
                    : throw new InvalidDataException(
                        $"{path}: <{saved.Element}> is '{value}', expected {string.Join(" or ", saved.Modes.Keys)}.");
            }
        }

        throw new InvalidDataException($"{path}: the file has no <{saved.Element}> element.");
    }
}
