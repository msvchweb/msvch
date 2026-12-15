using System;
using System.Diagnostics;
using System.IO;
using System.IO.Compression;
using System.Reflection;
using System.Text;
using System.Windows.Forms;

internal static class Setup {
    [STAThread]
    private static int Main(string[] args) {
        string temporary = null;
        bool verify = args.Length == 1 && args[0] == "--verify";
        try {
            string self = Assembly.GetExecutingAssembly().Location;
            using (FileStream file = File.OpenRead(self)) {
                if (file.Length < 16) throw new InvalidDataException();
                file.Position = file.Length - 16;
                long archiveLength;
                using (var reader = new BinaryReader(file, Encoding.ASCII, true)) {
                    archiveLength = reader.ReadInt64();
                    if (Encoding.ASCII.GetString(reader.ReadBytes(8)) != "MSVCHZIP")
                        throw new InvalidDataException("Installer payload missing.");
                }
                if (archiveLength <= 0 || archiveLength >= file.Length - 16) throw new InvalidDataException();
                string setupRoot = verify ? Path.GetTempPath() : Path.Combine(
                    Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "MsvchShorts");
                if (!Environment.Is64BitOperatingSystem) throw new PlatformNotSupportedException("Windows x64 required.");
                var disk = new DriveInfo(Path.GetPathRoot(setupRoot));
                if (disk.AvailableFreeSpace < archiveLength)
                    throw new IOException("설치 파일을 풀 공간이 부족합니다.");
                temporary = Path.Combine(setupRoot, "msvch-shorts-setup-" + Guid.NewGuid().ToString("N"));
                Directory.CreateDirectory(temporary);
                var zipPath = Path.Combine(temporary, "payload.zip");
                file.Position = file.Length - 16 - archiveLength;
                using (var zip = File.Create(zipPath)) {
                    var buffer = new byte[1024 * 1024];
                    while (archiveLength > 0) {
                        int length = file.Read(buffer, 0, (int)Math.Min(buffer.Length, archiveLength));
                        if (length == 0) throw new EndOfStreamException();
                        zip.Write(buffer, 0, length);
                        archiveLength -= length;
                    }
                }
                string extracted = Path.Combine(temporary, "app");
                using (var archive = ZipFile.OpenRead(zipPath)) {
                    long required = 0;
                    foreach (var entry in archive.Entries) required += entry.Length;
                    if (disk.AvailableFreeSpace < required)
                        throw new IOException("설치 공간이 부족합니다.");
                    if (!verify && disk.AvailableFreeSpace - required + archiveLength < 5L * 1024 * 1024 * 1024)
                        MessageBox.Show("설치 후 남는 공간이 5GB 미만입니다. 긴 설교를 제작하기 전 공간을 확보하세요.");
                }
                ZipFile.ExtractToDirectory(zipPath, extracted);
                File.Delete(zipPath);
                foreach (string path in new[] { "install.ps1", "worker.mjs", "speech.mjs", "sample-ko.wav", "runtime\\node.exe",
                         "runtime\\ffmpeg.exe", "runtime\\whisper-medium\\model.bin" }) {
                    if (!File.Exists(Path.Combine(extracted, path))) throw new FileNotFoundException(path);
                }
                if (verify) return 0;
                var info = new ProcessStartInfo {
                    FileName = Path.Combine(Environment.SystemDirectory, "WindowsPowerShell", "v1.0", "powershell.exe"),
                    Arguments = "-NoProfile -STA -WindowStyle Hidden -ExecutionPolicy RemoteSigned -File \"" +
                        Path.Combine(extracted, "install.ps1") + "\"",
                    UseShellExecute = false, CreateNoWindow = true,
                };
                using (Process process = Process.Start(info)) {
                    process.WaitForExit();
                    return process.ExitCode;
                }
            }
        } catch (Exception error) {
            if (!verify) MessageBox.Show(error.Message, "MSVCH Shorts installation");
            return 1;
        } finally {
            if (temporary != null && Directory.Exists(temporary)) {
                try { Directory.Delete(temporary, true); } catch (IOException) { }
            }
        }
    }
}
