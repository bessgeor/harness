using System.Drawing.Drawing2D;
using System.Drawing.Imaging;

namespace Parity.Capture.Ui;

/// <summary>
/// Draws a tooltip's picture over the picture of the window it belongs to, where the screen has it. A tooltip that
/// reaches outside the window grows the picture to hold both; what neither covers has one fixed colour.
/// </summary>
internal static class TooltipPicture
{
    public static readonly Color Fill = Color.Black;

    /// <summary>The size of the composed picture and where the window's and the tooltip's pictures go in it.</summary>
    /// <param name="window">The size of the window's picture, which is smaller than its bounds for an app Windows scales.</param>
    /// <param name="bounds">The window's visible bounds on the screen.</param>
    /// <param name="tooltip">The size of the tooltip's picture.</param>
    /// <param name="location">The tooltip's corner on the screen.</param>
    public static (Size Canvas, Point Window, Point Tooltip) Place(Size window, Rectangle bounds, Size tooltip, Point location)
    {
        (Size canvas, Point windowAt, IReadOnlyList<Point> at) = Place(window, bounds, [(tooltip, location)]);
        return (canvas, windowAt, at[0]);
    }

    /// <summary>As for one picture over the window, for several, as the menus of a path are: the canvas holds them all.</summary>
    public static (Size Canvas, Point Window, IReadOnlyList<Point> Overlays) Place(
        Size window, Rectangle bounds, IReadOnlyList<(Size Size, Point Location)> overlays)
    {
        Rectangle union = new(Point.Empty, window);
        List<Point> corners = [];
        foreach ((Size size, Point location) in overlays)
        {
            Point at = new(
                (int)Math.Round((location.X - bounds.X) * (window.Width / (double)bounds.Width)),
                (int)Math.Round((location.Y - bounds.Y) * (window.Height / (double)bounds.Height)));
            corners.Add(at);
            union = Rectangle.Union(union, new Rectangle(at, size));
        }

        return (union.Size, new Point(-union.X, -union.Y), corners.Select(at => new Point(at.X - union.X, at.Y - union.Y)).ToList());
    }

    /// <summary>The composed picture; the tooltip's transparent pixels, outside its window region, show what lies under them.</summary>
    public static Bitmap Compose(Bitmap window, Rectangle bounds, Bitmap tooltip, Point location) =>
        Compose(window, bounds, [(tooltip, location)]);

    /// <summary>The pictures over the window's, each where the screen has it, a later one over an earlier one.</summary>
    public static Bitmap Compose(Bitmap window, Rectangle bounds, IReadOnlyList<(Bitmap Picture, Point Location)> overlays)
    {
        (Size canvas, Point windowAt, IReadOnlyList<Point> corners) =
            Place(window.Size, bounds, overlays.Select(overlay => (overlay.Picture.Size, overlay.Location)).ToList());
        Bitmap composed = new(canvas.Width, canvas.Height, PixelFormat.Format32bppArgb);
        using Graphics graphics = Graphics.FromImage(composed);
        graphics.Clear(Fill);
        graphics.InterpolationMode = InterpolationMode.NearestNeighbor;
        graphics.PixelOffsetMode = PixelOffsetMode.Half;
        // The window's pixels are copied as they are, also those PrintWindow left transparent.
        graphics.CompositingMode = CompositingMode.SourceCopy;
        graphics.DrawImage(window, new Rectangle(windowAt, window.Size), new Rectangle(Point.Empty, window.Size), GraphicsUnit.Pixel);
        graphics.CompositingMode = CompositingMode.SourceOver;
        foreach (((Bitmap picture, _), Point at) in overlays.Zip(corners))
        {
            graphics.DrawImage(picture, new Rectangle(at, picture.Size), new Rectangle(Point.Empty, picture.Size), GraphicsUnit.Pixel);
        }

        return composed;
    }
}
