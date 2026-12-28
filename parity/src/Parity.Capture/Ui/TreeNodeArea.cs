namespace Parity.Capture.Ui;

/// <summary>
/// Where a tree's node, or a list's row, is on the screen. It has no window of its own, and its control gives its place in
/// its own pixels, of which a window Windows scales has fewer than the screen.
/// </summary>
internal static class TreeNodeArea
{
    /// <param name="node">The node's rectangle from the corner of the tree's client area, in the tree's own pixels.</param>
    /// <param name="client">That corner on the screen.</param>
    /// <param name="screen">The size of the tree's window on the screen.</param>
    /// <param name="own">That size as the tree counts it.</param>
    /// <param name="what">What is placed, for the failure to name.</param>
    public static Rectangle OnScreen(Rectangle node, Point client, Size screen, Size own, string what = "The tree's selected node")
    {
        double scale = screen.Width / (double)own.Width;
        // A node with no height or width, or a window whose width and height are not scaled alike, places nothing.
        if (node.Width <= 0 || node.Height <= 0 || own.Width <= 0 || !(Math.Abs(screen.Height / (double)own.Height - scale) <= 0.1))
        {
            throw new ActionFailedException(
                ActionFailureKind.Other,
                $"{what} cannot be placed: it is at {node} in a window {own} to itself and {screen} on the screen.");
        }

        int Scaled(int length) => (int)Math.Round(length * scale);
        return new Rectangle(client.X + Scaled(node.X), client.Y + Scaled(node.Y), Scaled(node.Width), Scaled(node.Height));
    }
}
