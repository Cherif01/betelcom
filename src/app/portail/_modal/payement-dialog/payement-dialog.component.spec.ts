import { ComponentFixture, TestBed } from '@angular/core/testing';

import { PayementDialogComponent } from './payement-dialog.component';

describe('PayementDialogComponent', () => {
  let component: PayementDialogComponent;
  let fixture: ComponentFixture<PayementDialogComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PayementDialogComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(PayementDialogComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
