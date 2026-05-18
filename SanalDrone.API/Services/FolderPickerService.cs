using System.Windows.Forms;

namespace SanalDrone.API.Services
{
    /// <summary>
    /// Windows klasör seçici — STA iş parçacığında mesaj döngüsü ile çalışır.
    /// </summary>
    public class FolderPickerService
    {
        public string? PickFolder(string description, TimeSpan timeout)
        {
            string? selectedPath = null;
            Exception? threadError = null;

            using var completed = new ManualResetEventSlim(false);

            var thread = new Thread(() =>
            {
                try
                {
                    Application.EnableVisualStyles();
                    Application.SetCompatibleTextRenderingDefault(false);

                    using var owner = new Form
                    {
                        Text = "SanalDrone",
                        Width = 0,
                        Height = 0,
                        ShowInTaskbar = false,
                        FormBorderStyle = FormBorderStyle.None,
                        StartPosition = FormStartPosition.CenterScreen,
                        TopMost = true,
                        Opacity = 0,
                    };

                    owner.Shown += (_, _) =>
                    {
                        try
                        {
                            owner.BringToFront();
                            owner.Activate();

                            using var dialog = new FolderBrowserDialog
                            {
                                Description = description,
                                UseDescriptionForTitle = true,
                                ShowNewFolderButton = true,
                            };

                            if (dialog.ShowDialog(owner) == DialogResult.OK)
                            {
                                selectedPath = dialog.SelectedPath;
                            }
                        }
                        finally
                        {
                            owner.Close();
                        }
                    };

                    Application.Run(owner);
                }
                catch (Exception ex)
                {
                    threadError = ex;
                }
                finally
                {
                    completed.Set();
                }
            });

            thread.SetApartmentState(ApartmentState.STA);
            thread.IsBackground = true;
            thread.Start();

            if (!completed.Wait(timeout))
            {
                throw new TimeoutException("Klasör seçimi zaman aşımına uğradı.");
            }

            if (threadError != null)
            {
                throw new InvalidOperationException(
                    "Klasör seçici açılamadı: " + threadError.Message,
                    threadError);
            }

            return selectedPath;
        }
    }
}
