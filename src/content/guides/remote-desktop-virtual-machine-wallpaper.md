---
title: "Fix Missing Wallpaper in Remote Desktop & VMs (RDP)"
description: "Restore a black or missing desktop wallpaper in Windows Remote Desktop (RDP), Hyper-V, VirtualBox, and VMware with exact Experience and policy settings."
h1: "Wallpaper missing in Remote Desktop or a virtual machine"
lead: "You connect to another PC and the desktop is a flat colour, or you open a virtual machine and the picture looks stretched and soft. Neither is a fault in the image. A remote session and a virtual machine are separate screens with their own settings, and both have good reasons to drop or resize the background. Here is what causes it and what to change."
breadcrumb: "Remote Desktop and virtual machines"
group: "Desktop"
badge: "Windows"
indexTitle: "Remote Desktop and VM Wallpaper: Fix Black or Stretched Backgrounds"
summary: "Why a remote session shows a plain background, how Hyper-V, VirtualBox and VMware resize the picture, and which wallpapers stay clean."
order: 75
articleClass: "prose"
llmsTitle: "Remote Desktop and VM Wallpaper"
llmsSummary: "Fix a black or plain background over Remote Desktop and a stretched picture in Hyper-V, VirtualBox or VMware"
llmsOrder: 30
quickAnswer: "Remote Desktop often leaves out the wallpaper to save bandwidth. In Remote Desktop Connection, open Show Options -> Experience, choose LAN (10 Mbps or higher) and tick Desktop background. In a virtual machine, install VirtualBox Guest Additions or VMware Tools, or use Enhanced Session in Hyper-V, so the guest screen follows the size of the window."
faqs:
  - q: "Why does my Remote Desktop wallpaper stay black even after checking 'Desktop background' in Experience?"
    a: "The remote PC may remove the wallpaper itself. On that PC, open gpedit.msc and go to Computer Configuration -> Administrative Templates -> Windows Components -> Remote Desktop Services -> Remote Desktop Session Host -> Remote Session Environment. Set 'Enforce Removal of Remote Desktop Wallpaper' to Disabled, then reconnect. If it is left at Not Configured, Windows Server may still hide the wallpaper."
  - q: "How do I fix a stretched or low-resolution wallpaper inside VirtualBox or VMware?"
    a: "In VirtualBox, choose Devices -> Insert Guest Additions CD Image and install it, then turn on View -> Auto-resize Guest Display. In VMware Workstation, install VMware Tools and turn on Autofit Guest in the View menu. Then use a wallpaper at least as large as the guest screen."
  - q: "Which wallpaper style uses the least bandwidth over Remote Desktop?"
    a: "Calm, simple pictures. Smooth gradients, plain walls and dark scenes with large even areas compress better than fine detail such as leaves or city lights. A solid colour uses the least of all."
faqId: "rdp-vm-wallpaper-faq-heading"
---

## Remote Desktop shows a plain or black background

Remote Desktop sends the screen over the network, and a full-screen photo is one of the most expensive things to send. So the connection often leaves it out on purpose.

- **The client turned it off.** In the Remote Desktop Connection app, click **Show Options → Experience** and tick **Desktop background**. The slower connection profiles clear this box automatically, so choose **LAN (10 Mbps or higher)**. With **Detect connection quality automatically**, Windows decides for itself and may still drop the picture on a slow link.
- **The server removes it.** A server or shared PC can enforce a plain background for every remote user. The policy is called **Enforce Removal of Remote Desktop Wallpaper**, under **Remote Desktop Session Host → Remote Session Environment**. If it is enabled, only the administrator can change it.
- **Your company sets the wallpaper.** On a work or school PC, a policy can force one picture or a solid colour for everyone. Your own choice is ignored; ask the administrator, or see [why a wallpaper will not change](/guides/wallpaper-wont-change/).
- **The remote PC has its own wallpaper.** Over Remote Desktop you see the remote machine's background, not the one on the PC in front of you. Set the picture on the remote machine, while connected, in **Settings → Personalization → Background**.

The remote session also uses its own resolution. If you connect full screen, it normally matches your monitor, so a wallpaper that suits your real screen size works there too; see the [screen resolution guide](/guides/screen-resolutions/) for the right size.

## The picture looks stretched or soft in a virtual machine

A virtual machine draws into a window. If the guest system thinks its screen is, say, 1024×768 while the window is far larger, everything including the wallpaper is scaled up and loses sharpness.

- **Install the guest tools.** VirtualBox Guest Additions and VMware Tools let the guest follow the window size. Without them the resolution often stays at a small default.
- **Use a resizable display mode.** In Hyper-V, connect with **Enhanced Session**, which lets you choose the screen size for a recent Windows guest. In VirtualBox, turn on **View → Auto-resize Guest Display**. In VMware Workstation, use **Autofit Guest** in the View menu.
- **Pick the fit that suits the shape.** If the window is not 16:9, choose **Fill** and accept a small crop, or use a wallpaper made for that shape. [Why a wallpaper looks zoomed or cropped](/guides/wallpaper-zoomed-or-cropped/) explains the options.
- **High-density host screens.** On a 4K or Retina host, a VM at 100% scaling looks tiny, and at fractional scaling it can look blurry. See the [display scaling guide](/guides/display-scaling/) and set the guest to a matching scale.

## Which wallpaper works best on a remote screen

- **Calm, low-contrast pictures.** Smooth gradients and soft scenes compress well, so they stay clean even when the connection is limited. Busy detail is where compression artefacts appear first.
- **A dark, quiet picture for a work VM.** It keeps windows and icons easy to read, and a different look from your own desktop makes it obvious which machine you are typing into. See [wallpapers that keep icon labels readable](/guides/wallpaper-for-desktop-icons/).
- **A different background per machine.** A colour or scene for each server or VM prevents mistakes such as running a command on the wrong one.

## Quick checklist

1. Is "Desktop background" ticked in the Experience tab of the Remote Desktop client?
2. Does the server or a company policy remove or force the wallpaper?
3. Are the guest tools installed and automatic resizing switched on in the VM?
4. Is the guest resolution close to the window size, and is the picture file at least that large?

<p class="muted">For the normal steps on the machine itself, see the <a href="/guides/windows-11/">Windows 11 guide</a> or the <a href="/guides/windows-10/">Windows 10 guide</a>.</p>

<div style="display:flex;gap:0.6rem;flex-wrap:wrap;margin-top:1.25rem;">
<a href="/new/" class="btn">See the newest wallpapers</a>
<a href="/guides/" class="btn secondary">All guides</a>
</div>
