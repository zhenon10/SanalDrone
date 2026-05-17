using Microsoft.AspNetCore.Mvc;
using System.Windows.Forms;

namespace SanalDrone.API.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    public class UtilController : ControllerBase
    {
        [HttpGet("pick-folder")]
        public IActionResult PickFolder()
        {
            string? selectedPath = null;

            var thread = new Thread(() =>
            {
                using var dialog = new FolderBrowserDialog
                {
                    Description = "Çıktı klasörünü seçin",
                    UseDescriptionForTitle = true,
                    ShowNewFolderButton = true
                };

                if (dialog.ShowDialog() == DialogResult.OK)
                {
                    selectedPath = dialog.SelectedPath;
                }
            });

            thread.SetApartmentState(ApartmentState.STA);
            thread.Start();
            thread.Join();

            return Ok(new { path = selectedPath ?? "" });
        }
    }
}
